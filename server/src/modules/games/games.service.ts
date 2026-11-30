/**
 * Catálogo de jogos: listagem/busca, detalhes e estatísticas da comunidade.
 */
import type { GameDTO } from '../../domain/api-types';
import { MESSAGES } from '../../domain/constants';
import { parseIdOrNotFound, tryParseId } from '../../domain/ids';
import { normalizeText } from '../../domain/text';
import { notFound } from '../../lib/http-error';
import { prisma, type DbClient } from '../../lib/prisma';
import { gameInclude, NO_ACTIVITY, toGameDTO, type GameActivity } from './games.mapper';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Notas e registros semanais do GameDex, por jogo. */
export async function loadGameActivity(
  gameIds?: number[],
  db: DbClient = prisma,
): Promise<Map<number, GameActivity>> {
  const gameFilter = gameIds ? { idJogo: { in: gameIds } } : {};
  const weekAgo = new Date(Date.now() - WEEK_MS);

  const [ratings, weekly] = await Promise.all([
    db.registroDiario.groupBy({
      by: ['idJogo'],
      where: { ...gameFilter, nota: { not: null } },
      _sum: { nota: true },
      _count: { nota: true },
    }),
    db.registroDiario.groupBy({
      by: ['idJogo'],
      where: { ...gameFilter, dataAtualizacao: { gte: weekAgo } },
      _count: { _all: true },
    }),
  ]);

  const activity = new Map<number, GameActivity>();
  const get = (id: number) => {
    let value = activity.get(id);
    if (!value) {
      value = { ...NO_ACTIVITY };
      activity.set(id, value);
    }
    return value;
  };
  for (const row of ratings) {
    const value = get(row.idJogo);
    value.ratingSum = Number(row._sum.nota ?? 0);
    value.ratingCount = row._count.nota;
  }
  for (const row of weekly) get(row.idJogo).weeklyCount = row._count._all;
  return activity;
}

export async function listGames(filters: { q?: string; genre?: string }): Promise<GameDTO[]> {
  const [jogos, activity] = await Promise.all([
    prisma.jogo.findMany({ include: gameInclude, orderBy: { id: 'asc' } }),
    loadGameActivity(),
  ]);
  let games = jogos.map((jogo) => toGameDTO(jogo, activity.get(jogo.id)));

  const genre = filters.genre ? normalizeText(filters.genre) : '';
  if (genre) {
    games = games.filter((g) => g.genres.some((name) => normalizeText(name) === genre));
  }

  // Mesma busca do app: título, estúdio, publicadora ou gênero, sem acentos.
  const q = filters.q ? normalizeText(filters.q) : '';
  if (q) {
    games = games.filter((g) =>
      [g.title, g.developer, g.publisher, ...g.genres].some((field) =>
        normalizeText(field).includes(q),
      ),
    );
  }
  return games;
}

export async function getGame(rawId: string): Promise<GameDTO> {
  const id = parseIdOrNotFound(rawId, MESSAGES.gameNotFound);
  const jogo = await prisma.jogo.findUnique({ where: { id }, include: gameInclude });
  if (!jogo) throw notFound(MESSAGES.gameNotFound);
  const activity = await loadGameActivity([id]);
  return toGameDTO(jogo, activity.get(id));
}

/** Jogo com os nomes das plataformas (usado para validar registros do diário). */
export async function findGameForDiary(id: number, db: DbClient = prisma) {
  const jogo = await db.jogo.findUnique({
    where: { id },
    select: {
      id: true,
      titulo: true,
      plataformas: {
        select: { plataforma: { select: { nome: true } } },
        orderBy: { ordem: 'asc' },
      },
    },
  });
  if (!jogo) return null;
  return {
    id: jogo.id,
    title: jogo.titulo,
    platforms: jogo.plataformas.map((p) => p.plataforma.nome),
  };
}

/**
 * Converte ids de jogos vindos do app ("3", "3", "x", "999") em ids
 * existentes, sem repetidos e na ordem original.
 */
export async function filterExistingGameIds(rawIds: string[], db: DbClient = prisma) {
  const parsed = [...new Set(rawIds)]
    .map(tryParseId)
    .filter((id): id is number => id !== null);
  if (parsed.length === 0) return [];
  const found = await db.jogo.findMany({ where: { id: { in: parsed } }, select: { id: true } });
  const existing = new Set(found.map((j) => j.id));
  return parsed.filter((id) => existing.has(id));
}
