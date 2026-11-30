/**
 * Dados do usuário autenticado: perfil, jogos favoritos e listas salvas.
 * (A lista de desejos fica em wishlist.service.ts.)
 */
import type { UserDTO } from '../../domain/api-types';
import {
  MAX_BIO_LENGTH,
  MAX_FAVORITE_GAMES,
  MAX_NAME_LENGTH,
  MAX_URL_LENGTH,
  MESSAGES,
} from '../../domain/constants';
import { parseIdOrNotFound, toApiId } from '../../domain/ids';
import type { Prisma } from '../../generated/prisma/client';
import { badRequest, conflict, forbidden, notFound } from '../../lib/http-error';
import { prisma } from '../../lib/prisma';
import { filterExistingGameIds } from '../games/games.service';
import { loadUserDTO } from '../users/users.service';
import type { UpdateProfileBody } from './me.schemas';

export function getMe(userId: number): Promise<UserDTO> {
  return loadUserDTO(userId, userId);
}

/** Mesmas regras do `updateProfile` do app (nome obrigatório, bio até 160). */
export async function updateProfile(userId: number, changes: UpdateProfileBody): Promise<UserDTO> {
  const data: Prisma.UsuarioUpdateInput = {};

  if (changes.name !== undefined) {
    const name = changes.name.trim();
    if (!name) throw badRequest('O nome não pode ficar vazio.');
    if (name.length > MAX_NAME_LENGTH) {
      throw badRequest(`O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`);
    }
    data.nomeCompleto = name;
  }

  if (changes.bio !== undefined) {
    const bio = changes.bio.trim();
    if (bio.length > MAX_BIO_LENGTH) {
      throw badRequest(`A bio pode ter no máximo ${MAX_BIO_LENGTH} caracteres.`);
    }
    data.bio = bio;
  }

  if (changes.avatarUrl !== undefined) {
    const url = changes.avatarUrl?.trim() ?? '';
    if (url && !/^https?:\/\/\S+$/i.test(url)) {
      throw badRequest('Informe uma URL de foto válida (http ou https).');
    }
    if (url.length > MAX_URL_LENGTH) {
      throw badRequest(`A URL da foto pode ter no máximo ${MAX_URL_LENGTH} caracteres.`);
    }
    data.avatarUrl = url || null;
  }

  if (Object.keys(data).length > 0) {
    await prisma.usuario.update({ where: { id: userId }, data });
  }
  return getMe(userId);
}

/**
 * Define os até 4 jogos favoritos, na ordem do array. Repetidos e ids
 * inexistentes são descartados ANTES de checar o limite (como no app).
 */
export async function setFavoriteGames(userId: number, rawIds: string[]): Promise<UserDTO> {
  const gameIds = await filterExistingGameIds(rawIds);
  if (gameIds.length > MAX_FAVORITE_GAMES) {
    throw badRequest(`Escolha no máximo ${MAX_FAVORITE_GAMES} jogos favoritos.`);
  }
  await prisma.$transaction([
    prisma.usuarioJogoFavorito.deleteMany({ where: { idUsuario: userId } }),
    prisma.usuarioJogoFavorito.createMany({
      data: gameIds.map((idJogo, index) => ({ idUsuario: userId, idJogo, posicao: index + 1 })),
    }),
  ]);
  return getMe(userId);
}

// ---------------------------------------------------------------------------
// Listas salvas (aba "Salvas")
// ---------------------------------------------------------------------------

export async function getSavedListIds(userId: number): Promise<string[]> {
  const saved = await prisma.listaSalva.findMany({
    where: { idUsuario: userId },
    orderBy: [{ dataSalvamento: 'asc' }, { idLista: 'asc' }],
    select: { idLista: true },
  });
  return saved.map((s) => toApiId(s.idLista));
}

/** Salva a lista de OUTRA pessoa (idempotente). */
export async function saveList(userId: number, rawListId: string): Promise<string[]> {
  const listId = parseIdOrNotFound(rawListId, MESSAGES.listNotFound);
  const lista = await prisma.lista.findUnique({
    where: { id: listId },
    select: { id: true, idUsuario: true, publica: true },
  });
  if (!lista) throw notFound(MESSAGES.listNotFound);
  if (lista.idUsuario === userId) throw conflict('Essa lista já é sua.');

  const already = await prisma.listaSalva.findUnique({
    where: { idUsuario_idLista: { idUsuario: userId, idLista: listId } },
  });
  if (!already) {
    if (!lista.publica) throw forbidden('Essa lista é privada.');
    await prisma.listaSalva.createMany({
      data: [{ idUsuario: userId, idLista: listId, dataSalvamento: new Date() }],
      skipDuplicates: true,
    });
  }
  return getSavedListIds(userId);
}

/** Remove dos "Salvas" (idempotente). */
export async function unsaveList(userId: number, rawListId: string): Promise<string[]> {
  const listId = parseIdOrNotFound(rawListId, MESSAGES.listNotFound);
  await prisma.listaSalva.deleteMany({ where: { idUsuario: userId, idLista: listId } });
  return getSavedListIds(userId);
}
