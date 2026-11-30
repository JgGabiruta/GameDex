/**
 * Constantes de domínio — espelham src/types/index.ts e as regras do
 * GameDexContext.tsx do app, para que API e app validem do mesmo jeito.
 */

export const GAME_STATUSES = ['jogando', 'zerado', 'abandonado', 'quero_jogar'] as const;
export type GameStatus = (typeof GAME_STATUSES)[number];

export const PLATFORMS = [
  'PC',
  'PlayStation 5',
  'PlayStation 4',
  'Xbox Series X|S',
  'Xbox One',
  'Nintendo Switch',
  'Mobile',
] as const;
export type GamePlatform = (typeof PLATFORMS)[number];

export const SOCIAL_PROVIDERS = ['google', 'apple'] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

/** Tipos de interacao_resenha. */
export const INTERACTION_LIKE = 'curtida';
export const INTERACTION_COMMENT = 'comentario';

export const MAX_REVIEW_LENGTH = 2000;
export const MAX_LIST_TITLE_LENGTH = 80;
export const MAX_LIST_DESCRIPTION_LENGTH = 300;
export const MAX_BIO_LENGTH = 160;
export const MAX_NAME_LENGTH = 120;
export const MAX_FAVORITE_GAMES = 4;
export const MAX_HOURS_PLAYED = 10000;
export const MIN_PASSWORD_LENGTH = 6;
/** Limite do bcrypt (bytes além disso seriam ignorados). */
export const MAX_PASSWORD_LENGTH = 72;
export const MAX_COMMENT_LENGTH = 500;
export const MAX_URL_LENGTH = 255;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const USERNAME_REGEX = /^[a-z0-9._]{3,20}$/;

/** Username da conta de demonstração (usada pelo login social simulado). */
export const DEMO_USERNAME = 'alexjoga';

/** Mensagens reaproveitadas do GameDexContext.tsx. */
export const MESSAGES = {
  loginRequired: 'Faça login para continuar.',
  sessionExpired: 'Sessão expirada. Faça login novamente.',
  internal: 'Erro interno no servidor. Tente novamente.',
  gameNotFound: 'Jogo não encontrado.',
  userNotFound: 'Usuário não encontrado.',
  entryNotFound: 'Registro não encontrado.',
  activityNotFound: 'Atividade não encontrada.',
  listNotFound: 'Lista não encontrada.',
} as const;
