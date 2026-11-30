/**
 * Jogo do banco (colunas em português, ids inteiros) → JSON do app (Game).
 */
import type { GameDTO } from '../../domain/api-types';
import type { GamePlatform } from '../../domain/constants';
import { toApiId } from '../../domain/ids';
import { round1 } from '../../domain/text';
import type { Prisma } from '../../generated/prisma/client';

export const gameInclude = {
  plataformas: { select: { plataforma: { select: { id: true, nome: true } } }, orderBy: { ordem: 'asc' } },
  generos: { select: { genero: { select: { nome: true } } }, orderBy: { ordem: 'asc' } },
} satisfies Prisma.JogoInclude;

export type JogoComRelacoes = Prisma.JogoGetPayload<{ include: typeof gameInclude }>;

/** Atividade do GameDex sobre um jogo (somada à linha de base do catálogo). */
export interface GameActivity {
  /** Soma das notas dadas no GameDex. */
  ratingSum: number;
  /** Quantidade de notas dadas no GameDex. */
  ratingCount: number;
  /** Registros do diário alterados nos últimos 7 dias. */
  weeklyCount: number;
}

export const NO_ACTIVITY: GameActivity = { ratingSum: 0, ratingCount: 0, weeklyCount: 0 };

/**
 * Estatísticas exibidas = linha de base do catálogo externo + atividade real:
 *  - averageRating = (média_base × total_base + soma_GameDex) / (total_base + qtd_GameDex)
 *  - ratingsCount  = total_base + qtd_GameDex
 *  - weeklyLogs    = registros_semana + registros alterados nos últimos 7 dias
 */
export function blendGameStats(
  jogo: Pick<JogoComRelacoes, 'notaMediaGeral' | 'totalAvaliacoes' | 'registrosSemana'>,
  activity: GameActivity,
) {
  const baseAverage = jogo.notaMediaGeral === null ? null : Number(jogo.notaMediaGeral);
  const baseCount = baseAverage === null ? 0 : jogo.totalAvaliacoes;
  const ratingsCount = baseCount + activity.ratingCount;
  const total = (baseAverage ?? 0) * baseCount + activity.ratingSum;
  return {
    averageRating: ratingsCount > 0 ? round1(total / ratingsCount) : 0,
    ratingsCount,
    weeklyLogs: jogo.registrosSemana + activity.weeklyCount,
  };
}

export function toGameDTO(jogo: JogoComRelacoes, activity: GameActivity = NO_ACTIVITY): GameDTO {
  // Na ordem do catálogo (jogo_plataforma.ordem): a primeira é a sugerida ao registrar.
  const platforms = jogo.plataformas.map((p) => p.plataforma.nome as GamePlatform);

  return {
    id: toApiId(jogo.id),
    title: jogo.titulo,
    coverUrl: jogo.capaUrl ?? '',
    bannerUrl: jogo.bannerUrl ?? jogo.capaUrl ?? '',
    developer: jogo.desenvolvedora ?? '',
    publisher: jogo.publicadora ?? '',
    releaseYear: jogo.anoLancamento ?? 0,
    genres: jogo.generos.map((g) => g.genero.nome),
    platforms,
    synopsis: jogo.sinopse ?? '',
    ...blendGameStats(jogo, activity),
  };
}
