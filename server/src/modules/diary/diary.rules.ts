/**
 * Regras do diário — porte fiel de `applyDiaryChanges` e
 * `validateDiaryChanges` do GameDexContext.tsx, agora executadas no servidor.
 */
import {
  GAME_STATUSES,
  MAX_HOURS_PLAYED,
  MAX_REVIEW_LENGTH,
  PLATFORMS,
  type GamePlatform,
  type GameStatus,
} from '../../domain/constants';
import { normalizeRating } from '../../domain/rating';
import { round1 } from '../../domain/text';

/**
 * Alterações enviadas pelo app. Convenção: `undefined` = manter o valor atual;
 * `null` = limpar o campo.
 */
export interface DiaryChanges {
  status?: GameStatus;
  platform?: GamePlatform;
  rating?: number | null;
  review?: string;
  hoursPlayed?: number | null;
  sharedToFeed?: boolean;
  containsSpoilers?: boolean;
  startedAt?: string | null;
  finishedAt?: string | null;
}

/** Estado "editável" de um registro (o que as regras manipulam). */
export interface EntryState {
  status: GameStatus;
  rating: number | null;
  review: string;
  platform: GamePlatform;
  hoursPlayed: number | null;
  sharedToFeed: boolean;
  containsSpoilers: boolean;
  startedAt: Date | null;
  finishedAt: Date | null;
}

/** Datas do diário aceitas: de 1970 até o ano que vem (folga de fuso horário). */
export const MIN_DIARY_YEAR = 1970;

/**
 * Data válida = o texto é uma data E o ano está numa faixa sensata. Sem a faixa,
 * datas que o JS aceita mas o PostgreSQL não armazena (ano 0, anos negativos ou
 * "expandidos" como +200000) chegavam ao banco e viravam erro 500.
 */
const isValidDate = (value: string) => {
  const time = Date.parse(value);
  if (Number.isNaN(time)) return false;
  const year = new Date(time).getUTCFullYear();
  return year >= MIN_DIARY_YEAR && year <= new Date().getUTCFullYear() + 1;
};

/** Registro "em branco" usado quando o jogo ainda não está no diário. */
export function blankEntryState(status: GameStatus, platform: GamePlatform): EntryState {
  return {
    status,
    rating: null,
    review: '',
    platform,
    hoursPlayed: null,
    sharedToFeed: true,
    containsSpoilers: false,
    startedAt: null,
    finishedAt: null,
  };
}

/** Valida os campos enviados. Devolve a mensagem de erro ou `null` se estiver tudo certo. */
export function validateDiaryChanges(
  game: { title: string; platforms: string[] },
  changes: DiaryChanges,
): string | null {
  if (changes.status !== undefined && !GAME_STATUSES.includes(changes.status)) {
    return 'Status inválido.';
  }
  if (changes.platform !== undefined) {
    if (!PLATFORMS.includes(changes.platform)) return 'Plataforma inválida.';
    if (!game.platforms.includes(changes.platform)) {
      return `${game.title} não está disponível para ${changes.platform}.`;
    }
  }
  if (changes.review !== undefined && changes.review.trim().length > MAX_REVIEW_LENGTH) {
    return `A resenha pode ter no máximo ${MAX_REVIEW_LENGTH.toLocaleString('pt-BR')} caracteres.`;
  }
  if (
    changes.rating != null &&
    (!Number.isFinite(changes.rating) || changes.rating < 0 || changes.rating > 5)
  ) {
    return 'A nota deve ficar entre 0,5 e 5 estrelas.';
  }
  if (
    changes.hoursPlayed != null &&
    (!Number.isFinite(changes.hoursPlayed) ||
      changes.hoursPlayed < 0 ||
      changes.hoursPlayed > MAX_HOURS_PLAYED)
  ) {
    return 'Informe um número de horas válido.';
  }
  for (const date of [changes.startedAt, changes.finishedAt]) {
    if (date != null && !isValidDate(date)) return 'Data inválida.';
  }
  if (
    changes.startedAt != null &&
    changes.finishedAt != null &&
    Date.parse(changes.startedAt) > Date.parse(changes.finishedAt)
  ) {
    return 'A data de início não pode ser depois da data de término.';
  }
  return null;
}

/**
 * Aplica as alterações sobre um registro:
 *  - "Quero Jogar" nunca tem nota (rating vira null).
 *  - A nota é normalizada para 0.5–5 (de meia em meia) ou null.
 *  - Resenha salva sem espaços nas pontas; horas arredondadas em 1 casa.
 *  - Ao virar "Jogando" sem data de início, preenche `startedAt` com agora;
 *    ao virar "Concluído" (zerado) sem data de término, preenche `finishedAt`.
 */
export function applyDiaryChanges(base: EntryState, changes: DiaryChanges, now: Date): EntryState {
  const status = changes.status ?? base.status;

  let rating = changes.rating !== undefined ? normalizeRating(changes.rating) : base.rating;
  if (status === 'quero_jogar') rating = null;

  const hoursPlayed =
    changes.hoursPlayed !== undefined
      ? changes.hoursPlayed === null
        ? null
        : round1(changes.hoursPlayed)
      : base.hoursPlayed;

  const toDate = (value: string | null) => (value === null ? null : new Date(value));
  let startedAt = changes.startedAt !== undefined ? toDate(changes.startedAt) : base.startedAt;
  let finishedAt = changes.finishedAt !== undefined ? toDate(changes.finishedAt) : base.finishedAt;
  if (status === 'jogando' && startedAt === null && changes.startedAt === undefined) {
    startedAt = now;
  }
  if (status === 'zerado' && finishedAt === null && changes.finishedAt === undefined) {
    finishedAt = now;
  }

  return {
    status,
    rating,
    review: changes.review !== undefined ? changes.review.trim() : base.review,
    platform: changes.platform ?? base.platform,
    hoursPlayed,
    sharedToFeed: changes.sharedToFeed ?? base.sharedToFeed,
    containsSpoilers: changes.containsSpoilers ?? base.containsSpoilers,
    startedAt,
    finishedAt,
  };
}
