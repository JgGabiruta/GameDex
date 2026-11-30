/**
 * Diário: registros (upsert por usuário+jogo), curtidas e comentários.
 *
 * Visibilidade: um registro é visível para quem pede se estiver compartilhado
 * no feed (`compartilhado_feed`) OU se for do próprio usuário.
 */
import type { CommentDTO, DiaryEntryDTO, WishlistDTO } from '../../domain/api-types';
import {
  INTERACTION_COMMENT,
  INTERACTION_LIKE,
  MAX_COMMENT_LENGTH,
  MESSAGES,
  type GamePlatform,
  type GameStatus,
} from '../../domain/constants';
import { parseIdOrNotFound, tryParseId } from '../../domain/ids';
import type { Prisma } from '../../generated/prisma/client';
import { badRequest, forbidden, notFound } from '../../lib/http-error';
import { prisma, type DbClient } from '../../lib/prisma';
import { findGameForDiary } from '../games/games.service';
import { getWishlist, syncWishlistWithStatus } from '../me/wishlist.service';
import {
  decimalToNumber,
  entryInclude,
  NO_COUNTS,
  toCommentDTO,
  toDiaryEntryDTO,
  type EntryCounts,
  type RegistroComRelacoes,
} from './diary.mapper';
import {
  applyDiaryChanges,
  blankEntryState,
  validateDiaryChanges,
  type DiaryChanges,
  type EntryState,
} from './diary.rules';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const visibleTo = (viewerId: number): Prisma.RegistroDiarioWhereInput => ({
  OR: [{ compartilhadoFeed: true }, { idUsuario: viewerId }],
});

/**
 * Curtidas (de OUTRAS pessoas) e comentários de cada registro, numa única
 * consulta agrupada. A curtida de quem pede é somada pelo próprio app.
 */
export async function loadEntryCounts(
  entryIds: number[],
  viewerId: number,
  db: DbClient = prisma,
): Promise<Map<number, EntryCounts>> {
  const counts = new Map<number, EntryCounts>();
  if (entryIds.length === 0) return counts;

  const rows = await db.interacaoResenha.groupBy({
    by: ['idRegistro', 'tipo'],
    where: {
      idRegistro: { in: entryIds },
      OR: [{ tipo: INTERACTION_COMMENT }, { tipo: INTERACTION_LIKE, idUsuario: { not: viewerId } }],
    },
    _count: { _all: true },
  });
  for (const row of rows) {
    const value = counts.get(row.idRegistro) ?? { ...NO_COUNTS };
    if (row.tipo === INTERACTION_LIKE) value.likes = row._count._all;
    else value.comments = row._count._all;
    counts.set(row.idRegistro, value);
  }
  return counts;
}

async function toDTOs(registros: RegistroComRelacoes[], viewerId: number) {
  const counts = await loadEntryCounts(
    registros.map((r) => r.id),
    viewerId,
  );
  return registros.map((r) => toDiaryEntryDTO(r, counts.get(r.id)));
}

export async function loadEntryDTO(entryId: number, viewerId: number): Promise<DiaryEntryDTO> {
  const registro = await prisma.registroDiario.findUnique({
    where: { id: entryId },
    include: entryInclude,
  });
  if (!registro) throw notFound(MESSAGES.entryNotFound);
  const [dto] = await toDTOs([registro], viewerId);
  return dto!;
}

function toEntryState(registro: RegistroComRelacoes, fallbackPlatform: GamePlatform): EntryState {
  return {
    status: registro.status as GameStatus,
    rating: decimalToNumber(registro.nota),
    review: registro.resenha,
    platform: (registro.plataformaJogada?.nome as GamePlatform | undefined) ?? fallbackPlatform,
    hoursPlayed: decimalToNumber(registro.horasJogadas),
    sharedToFeed: registro.compartilhadoFeed,
    containsSpoilers: registro.contemSpoilers,
    startedAt: registro.dataInicio,
    finishedAt: registro.dataConclusao,
  };
}

/** Estado → colunas do banco. */
async function toEntryData(db: DbClient, state: EntryState, now: Date) {
  const plataforma = await db.plataforma.findUnique({
    where: { nome: state.platform },
    select: { id: true },
  });
  if (!plataforma) throw badRequest('Plataforma inválida.');
  return {
    status: state.status,
    nota: state.rating,
    resenha: state.review,
    idPlataformaJogada: plataforma.id,
    horasJogadas: state.hoursPlayed,
    compartilhadoFeed: state.sharedToFeed,
    contemSpoilers: state.containsSpoilers,
    dataInicio: state.startedAt,
    dataConclusao: state.finishedAt,
    dataAtualizacao: now,
  };
}

/** Registro visível para quem pede (senão 404, sem revelar que existe). */
async function findVisibleEntry(rawId: string, viewerId: number, message: string) {
  const id = parseIdOrNotFound(rawId, message);
  const registro = await prisma.registroDiario.findFirst({
    where: { id, ...visibleTo(viewerId) },
    include: entryInclude,
  });
  if (!registro) throw notFound(message);
  return registro;
}

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------

export async function listEntries(
  viewerId: number,
  filters: { gameId?: string; userId?: string },
): Promise<DiaryEntryDTO[]> {
  const where: Prisma.RegistroDiarioWhereInput = visibleTo(viewerId);
  const and: Prisma.RegistroDiarioWhereInput[] = [where];

  if (filters.gameId !== undefined) {
    const gameId = tryParseId(filters.gameId);
    if (gameId === null) return [];
    and.push({ idJogo: gameId });
  }
  if (filters.userId !== undefined) {
    const userId = tryParseId(filters.userId);
    if (userId === null) return [];
    and.push({ idUsuario: userId });
  }

  const registros = await prisma.registroDiario.findMany({
    where: { AND: and },
    include: entryInclude,
    orderBy: [{ dataAtualizacao: 'desc' }, { id: 'desc' }],
  });
  return toDTOs(registros, viewerId);
}

// ---------------------------------------------------------------------------
// Criar / atualizar / remover
// ---------------------------------------------------------------------------

export interface DiaryEntryInput extends DiaryChanges {
  gameId: string;
  status: GameStatus;
  platform: GamePlatform;
}

export interface SaveEntryResult {
  created: boolean;
  entry: DiaryEntryDTO;
  wishlist: WishlistDTO;
}

/**
 * "Registrar jogo": cria o registro ou, se o usuário já tiver um para esse
 * jogo, ATUALIZA o existente mesclando os campos enviados. As regras 1 e 2
 * da wishlist só valem quando o registro é criado ou muda de status — tudo
 * numa única transação.
 */
export async function saveEntry(userId: number, input: DiaryEntryInput): Promise<SaveEntryResult> {
  const gameId = parseIdOrNotFound(input.gameId, MESSAGES.gameNotFound);
  const game = await findGameForDiary(gameId);
  if (!game) throw notFound(MESSAGES.gameNotFound);

  const error = validateDiaryChanges(game, input);
  if (error) throw badRequest(error);

  const now = new Date();
  const { entryId, created } = await prisma.$transaction(async (tx) => {
    const existing = await tx.registroDiario.findUnique({
      where: { idUsuario_idJogo: { idUsuario: userId, idJogo: gameId } },
      include: entryInclude,
    });
    const base = existing
      ? toEntryState(existing, input.platform)
      : blankEntryState(input.status, input.platform);
    const next = applyDiaryChanges(base, input, now);
    const data = await toEntryData(tx, next, now);

    const saved = existing
      ? await tx.registroDiario.update({ where: { id: existing.id }, data, select: { id: true } })
      : await tx.registroDiario.create({
          data: { ...data, idUsuario: userId, idJogo: gameId, dataRegistro: now },
          select: { id: true },
        });

    if (!existing || existing.status !== next.status) {
      await syncWishlistWithStatus(tx, userId, gameId, next.status, now);
    }
    return { entryId: saved.id, created: !existing };
  });

  const [entry, wishlist] = await Promise.all([
    loadEntryDTO(entryId, userId),
    getWishlist(userId),
  ]);
  return { created, entry, wishlist };
}

/** Atualização parcial de um registro (só o dono). */
export async function updateEntry(
  userId: number,
  rawId: string,
  changes: DiaryChanges,
): Promise<{ entry: DiaryEntryDTO; wishlist: WishlistDTO }> {
  const current = await findVisibleEntry(rawId, userId, MESSAGES.entryNotFound);
  if (current.idUsuario !== userId) throw forbidden('Você só pode editar os seus registros.');

  const game = await findGameForDiary(current.idJogo);
  if (!game) throw notFound(MESSAGES.gameNotFound);

  const error = validateDiaryChanges(game, changes);
  if (error) throw badRequest(error);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const fresh = await tx.registroDiario.findUnique({
      where: { id: current.id },
      include: entryInclude,
    });
    if (!fresh) throw notFound(MESSAGES.entryNotFound);
    const fallback = (game.platforms[0] ?? 'PC') as GamePlatform;
    const next = applyDiaryChanges(toEntryState(fresh, fallback), changes, now);
    await tx.registroDiario.update({
      where: { id: fresh.id },
      data: await toEntryData(tx, next, now),
    });
    if (fresh.status !== next.status) {
      await syncWishlistWithStatus(tx, userId, fresh.idJogo, next.status, now);
    }
  });

  const [entry, wishlist] = await Promise.all([
    loadEntryDTO(current.id, userId),
    getWishlist(userId),
  ]);
  return { entry, wishlist };
}

/** Remove um registro (só o dono). Curtidas/comentários/tags caem em cascata. */
export async function removeEntry(userId: number, rawId: string): Promise<void> {
  const entry = await findVisibleEntry(rawId, userId, MESSAGES.entryNotFound);
  if (entry.idUsuario !== userId) throw forbidden('Você só pode remover os seus registros.');
  await prisma.registroDiario.delete({ where: { id: entry.id } });
}

// ---------------------------------------------------------------------------
// Curtidas
// ---------------------------------------------------------------------------

/** Curtidas de base + curtidas reais de OUTRAS pessoas (mesma conta do toDiaryEntryDTO). */
async function countOtherLikes(entry: { id: number; curtidasBase: number }, viewerId: number) {
  const real = await prisma.interacaoResenha.count({
    where: { idRegistro: entry.id, tipo: INTERACTION_LIKE, idUsuario: { not: viewerId } },
  });
  return entry.curtidasBase + real;
}

/** Curte (idempotente: o índice único parcial impede curtidas duplicadas). */
export async function likeEntry(userId: number, rawId: string) {
  const entry = await findVisibleEntry(rawId, userId, MESSAGES.activityNotFound);
  await prisma.interacaoResenha.createMany({
    data: [{ idRegistro: entry.id, idUsuario: userId, tipo: INTERACTION_LIKE }],
    skipDuplicates: true,
  });
  return { liked: true as const, likesCount: await countOtherLikes(entry, userId) };
}

/** Descurte (idempotente). */
export async function unlikeEntry(userId: number, rawId: string) {
  const entry = await findVisibleEntry(rawId, userId, MESSAGES.activityNotFound);
  await prisma.interacaoResenha.deleteMany({
    where: { idRegistro: entry.id, idUsuario: userId, tipo: INTERACTION_LIKE },
  });
  return { liked: false as const, likesCount: await countOtherLikes(entry, userId) };
}

/** Ids dos registros que o usuário curtiu. */
export async function listLikedEntryIds(userId: number): Promise<string[]> {
  const likes = await prisma.interacaoResenha.findMany({
    where: { idUsuario: userId, tipo: INTERACTION_LIKE },
    select: { idRegistro: true },
    orderBy: { dataInteracao: 'asc' },
  });
  return likes.map((l) => String(l.idRegistro));
}

// ---------------------------------------------------------------------------
// Comentários
// ---------------------------------------------------------------------------

export async function listComments(userId: number, rawId: string): Promise<CommentDTO[]> {
  const entry = await findVisibleEntry(rawId, userId, MESSAGES.activityNotFound);
  const comments = await prisma.interacaoResenha.findMany({
    where: { idRegistro: entry.id, tipo: INTERACTION_COMMENT },
    orderBy: [{ dataInteracao: 'asc' }, { id: 'asc' }],
  });
  return comments.map(toCommentDTO);
}

export async function addComment(userId: number, rawId: string, rawText: string): Promise<CommentDTO> {
  const entry = await findVisibleEntry(rawId, userId, MESSAGES.activityNotFound);
  const text = rawText.trim();
  if (!text) throw badRequest('Escreva um comentário.');
  if (text.length > MAX_COMMENT_LENGTH) {
    throw badRequest(`O comentário pode ter no máximo ${MAX_COMMENT_LENGTH} caracteres.`);
  }
  const comment = await prisma.interacaoResenha.create({
    data: { idRegistro: entry.id, idUsuario: userId, tipo: INTERACTION_COMMENT, textoComentario: text },
  });
  return toCommentDTO(comment);
}
