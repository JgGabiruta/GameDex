/**
 * Listas personalizadas. Regras do GameDexContext.tsx:
 *  - título obrigatório (até 80 caracteres), descrição opcional;
 *  - jogos sem repetição, só jogos existentes, na ordem enviada;
 *  - só o dono edita/remove; listas privadas de outras pessoas são invisíveis.
 *
 * A lista virtual "Quero jogar" (id 'wishlist') existe só no app; aqui ela
 * corresponde a /api/me/wishlist. /api/lists/wishlist responde 404.
 */
import type { GameListDTO } from '../../domain/api-types';
import {
  MAX_LIST_DESCRIPTION_LENGTH,
  MAX_LIST_TITLE_LENGTH,
  MESSAGES,
} from '../../domain/constants';
import { parseIdOrNotFound } from '../../domain/ids';
import { normalizeText } from '../../domain/text';
import type { Prisma } from '../../generated/prisma/client';
import { badRequest, forbidden, notFound } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { filterExistingGameIds } from '../games/games.service';
import { listInclude, toGameListDTO } from './lists.mapper';

// ---------------------------------------------------------------------------
// Validação
// ---------------------------------------------------------------------------

function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) throw badRequest('Dê um nome para a lista.');
  if (trimmed.length > MAX_LIST_TITLE_LENGTH) {
    throw badRequest(`O nome pode ter no máximo ${MAX_LIST_TITLE_LENGTH} caracteres.`);
  }
  return trimmed;
}

function validateDescription(description: string): string {
  const trimmed = description.trim();
  if (trimmed.length > MAX_LIST_DESCRIPTION_LENGTH) {
    throw badRequest(`A descrição pode ter no máximo ${MAX_LIST_DESCRIPTION_LENGTH} caracteres.`);
  }
  return trimmed;
}

const visibleTo = (viewerId: number): Prisma.ListaWhereInput => ({
  OR: [{ publica: true }, { idUsuario: viewerId }],
});

/** Lista visível para quem pede (pública ou própria), senão 404. */
async function findVisibleList(rawId: string, viewerId: number) {
  const id = parseIdOrNotFound(rawId, MESSAGES.listNotFound);
  const lista = await prisma.lista.findFirst({ where: { id, ...visibleTo(viewerId) } });
  if (!lista) throw notFound(MESSAGES.listNotFound);
  return lista;
}

/** Lista que pertence a quem pede (403 se for de outra pessoa). */
async function findOwnedList(rawId: string, viewerId: number) {
  const lista = await findVisibleList(rawId, viewerId);
  if (lista.idUsuario !== viewerId) throw forbidden('Você só pode editar as suas listas.');
  return lista;
}

async function loadListDTO(id: number): Promise<GameListDTO> {
  const lista = await prisma.lista.findUnique({ where: { id }, include: listInclude });
  if (!lista) throw notFound(MESSAGES.listNotFound);
  return toGameListDTO(lista);
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

/** Listas públicas + as próprias, das alteradas mais recentemente às mais antigas. */
export async function listLists(viewerId: number, q?: string): Promise<GameListDTO[]> {
  const listas = await prisma.lista.findMany({
    where: visibleTo(viewerId),
    include: listInclude,
    orderBy: [{ dataAtualizacao: 'desc' }, { id: 'desc' }],
  });
  const query = q ? normalizeText(q) : '';
  const filtered = query
    ? listas.filter((l) => normalizeText(l.titulo).includes(query))
    : listas;
  return filtered.map(toGameListDTO);
}

export async function getList(viewerId: number, rawId: string): Promise<GameListDTO> {
  const lista = await findVisibleList(rawId, viewerId);
  return loadListDTO(lista.id);
}

// ---------------------------------------------------------------------------
// Criar / editar / remover
// ---------------------------------------------------------------------------

export async function createList(
  viewerId: number,
  input: { title: string; description?: string; gameIds?: string[]; isPublic?: boolean },
): Promise<GameListDTO> {
  const title = validateTitle(input.title);
  const description = validateDescription(input.description ?? '');
  const gameIds = await filterExistingGameIds(input.gameIds ?? []);
  const now = new Date();

  const lista = await prisma.lista.create({
    data: {
      idUsuario: viewerId,
      titulo: title,
      descricao: description,
      publica: input.isPublic ?? true,
      dataCriacao: now,
      dataAtualizacao: now,
      jogos: { create: gameIds.map((idJogo, index) => ({ idJogo, ordem: index + 1 })) },
    },
    include: listInclude,
  });
  return toGameListDTO(lista);
}

export async function updateList(
  viewerId: number,
  rawId: string,
  changes: { title?: string; description?: string; isPublic?: boolean },
): Promise<GameListDTO> {
  const lista = await findOwnedList(rawId, viewerId);
  const data: Prisma.ListaUpdateInput = { dataAtualizacao: new Date() };
  if (changes.title !== undefined) data.titulo = validateTitle(changes.title);
  if (changes.description !== undefined) data.descricao = validateDescription(changes.description);
  if (changes.isPublic !== undefined) data.publica = changes.isPublic;

  const updated = await prisma.lista.update({
    where: { id: lista.id },
    data,
    include: listInclude,
  });
  return toGameListDTO(updated);
}

/** Remove a lista (lista_jogo e lista_salva caem em cascata). */
export async function deleteList(viewerId: number, rawId: string): Promise<void> {
  const lista = await findOwnedList(rawId, viewerId);
  await prisma.lista.delete({ where: { id: lista.id } });
}

/** Adiciona um jogo no FINAL da lista (idempotente). */
export async function addGame(viewerId: number, rawId: string, rawGameId: string) {
  const lista = await findOwnedList(rawId, viewerId);
  const gameId = parseIdOrNotFound(rawGameId, MESSAGES.gameNotFound);
  const jogo = await prisma.jogo.findUnique({ where: { id: gameId }, select: { id: true } });
  if (!jogo) throw notFound(MESSAGES.gameNotFound);

  await prisma.$transaction(async (tx) => {
    const already = await tx.listaJogo.findUnique({
      where: { idLista_idJogo: { idLista: lista.id, idJogo: gameId } },
    });
    if (already) return;
    const { _max } = await tx.listaJogo.aggregate({
      where: { idLista: lista.id },
      _max: { ordem: true },
    });
    await tx.listaJogo.create({
      data: { idLista: lista.id, idJogo: gameId, ordem: (_max.ordem ?? 0) + 1 },
    });
    await tx.lista.update({ where: { id: lista.id }, data: { dataAtualizacao: new Date() } });
  });
  return loadListDTO(lista.id);
}

/** Remove um jogo da lista (idempotente) e recompacta a ordem (1, 2, 3...). */
export async function removeGame(viewerId: number, rawId: string, rawGameId: string) {
  const lista = await findOwnedList(rawId, viewerId);
  const gameId = parseIdOrNotFound(rawGameId, MESSAGES.gameNotFound);

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.listaJogo.deleteMany({
      where: { idLista: lista.id, idJogo: gameId },
    });
    if (count === 0) return;
    const remaining = await tx.listaJogo.findMany({
      where: { idLista: lista.id },
      orderBy: { ordem: 'asc' },
      select: { idJogo: true, ordem: true },
    });
    for (const [index, item] of remaining.entries()) {
      if (item.ordem !== index + 1) {
        await tx.listaJogo.update({
          where: { idLista_idJogo: { idLista: lista.id, idJogo: item.idJogo } },
          data: { ordem: index + 1 },
        });
      }
    }
    await tx.lista.update({ where: { id: lista.id }, data: { dataAtualizacao: new Date() } });
  });
  return loadListDTO(lista.id);
}
