/**
 * Tipos de domínio do GameDex.
 *
 * Tudo que representa "dados do app" (jogo, usuário, registro de diário,
 * wishlist e listas) é definido aqui, num único lugar, para ser reutilizado
 * pelo Contexto, pela camada HTTP (src/services) e pelas telas.
 *
 * Os formatos são EXATAMENTE os do JSON da API REST (server/): os mappers do
 * back-end convertem as linhas do banco (colunas em português, ids inteiros)
 * para estes objetos (campos em inglês, ids em texto).
 *
 * Este arquivo não importa nada de React Native, então pode ser usado também
 * em scripts Node (ex.: um teste de fumaça da API).
 */

// ---------------------------------------------------------------------------
// Status de um jogo no diário
// ---------------------------------------------------------------------------

/** Chaves internas (sem acento/espaço) usadas no código. */
export type GameStatus = 'jogando' | 'zerado' | 'abandonado' | 'quero_jogar';

/** Ordem em que os status aparecem no seletor "Status do jogo". */
export const GAME_STATUSES: readonly GameStatus[] = [
  'jogando',
  'zerado',
  'abandonado',
  'quero_jogar',
] as const;

/**
 * Rótulos exibidos. O protótipo do Figma usa "Concluído" para o status
 * "Zerado" — para voltar ao termo "Zerado", troque só a linha abaixo.
 */
export const GAME_STATUS_LABELS: Record<GameStatus, string> = {
  jogando: 'Jogando',
  zerado: 'Concluído',
  abandonado: 'Abandonado',
  quero_jogar: 'Quero jogar',
};

/** Frase usada no feed: "Marina Costa · concluiu um jogo · há 2 h". */
export const GAME_STATUS_ACTIVITY: Record<GameStatus, string> = {
  jogando: 'começou a jogar',
  zerado: 'concluiu um jogo',
  abandonado: 'abandonou um jogo',
  quero_jogar: 'quer jogar',
};

/** Rótulo do campo de data no modal de registro, conforme o status. */
export const GAME_STATUS_DATE_LABELS: Record<GameStatus, string | null> = {
  jogando: 'Data de início',
  zerado: 'Data da conclusão',
  abandonado: 'Data em que parou',
  quero_jogar: null, // sem campo de data
};

// ---------------------------------------------------------------------------
// Plataformas
// ---------------------------------------------------------------------------

export type GamePlatform =
  | 'PC'
  | 'PlayStation 5'
  | 'PlayStation 4'
  | 'Xbox Series X|S'
  | 'Xbox One'
  | 'Nintendo Switch'
  | 'Mobile';

export const PLATFORMS: readonly GamePlatform[] = [
  'PC',
  'PlayStation 5',
  'PlayStation 4',
  'Xbox Series X|S',
  'Xbox One',
  'Nintendo Switch',
  'Mobile',
] as const;

/** Abreviações para espaços curtos ("2017 · PC", "PS5 · 18 h jogadas"). */
export const PLATFORM_SHORT_LABELS: Record<GamePlatform, string> = {
  PC: 'PC',
  'PlayStation 5': 'PS5',
  'PlayStation 4': 'PS4',
  'Xbox Series X|S': 'Xbox Series',
  'Xbox One': 'Xbox One',
  'Nintendo Switch': 'Switch',
  Mobile: 'Mobile',
};

// ---------------------------------------------------------------------------
// Nota (0.5 a 5 estrelas, de meia em meia)
// ---------------------------------------------------------------------------

/**
 * Nota permitida. O tipo literal impede valores como 3.7 ou 6 em tempo de
 * compilação. Para converter números "soltos" use `normalizeRating`.
 */
export type Rating = 0.5 | 1 | 1.5 | 2 | 2.5 | 3 | 3.5 | 4 | 4.5 | 5;

// ---------------------------------------------------------------------------
// Entidades
// ---------------------------------------------------------------------------

export interface Game {
  id: string;
  title: string;
  /** Capa em pé (2:3) — cards do feed, favoritos, listas. */
  coverUrl: string;
  /** Imagem horizontal — grade do Explorar e topo dos Detalhes. */
  bannerUrl: string;
  developer: string;
  publisher: string;
  releaseYear: number;
  /** O primeiro gênero é o "principal", exibido em "2022 · RPG". */
  genres: string[];
  platforms: GamePlatform[];
  synopsis: string;
  /** Média da comunidade (base do catálogo + notas do GameDex), de 0 a 5. */
  averageRating: number;
  ratingsCount: number;
  /** Registros na última semana — ordena "Em alta na comunidade". */
  weeklyLogs: number;
}

export interface User {
  id: string;
  name: string;
  username: string;
  /** E-mail real só do usuário logado; para as outras pessoas a API manda `''` (privacidade). */
  email: string;
  /** `null` = sem foto (a UI mostra o ícone de pessoa, como no protótipo). */
  avatarUrl: string | null;
  bio: string;
  /** Quem esta pessoa segue (alimenta a aba "Seguindo" do Início). */
  followingIds: string[];
  /** Contadores públicos exibidos no perfil (calculados pelo servidor). */
  followersCount: number;
  followingCount: number;
  /** Até 4 jogos favoritos exibidos no perfil. */
  favoriteGameIds: string[];
}

/**
 * Registro do diário: a relação de UM usuário com UM jogo.
 * Existe no máximo um registro por par (userId, gameId); salvar de novo
 * atualiza o existente (ver `saveDiaryEntry` no Contexto).
 */
export interface DiaryEntry {
  id: string;
  userId: string;
  gameId: string;
  status: GameStatus;
  /** `null` = sem nota. Registros "Quero Jogar" nunca têm nota. */
  rating: Rating | null;
  /** Resenha em texto livre ('' quando não há). */
  review: string;
  platform: GamePlatform;
  /** Horas jogadas ("18 h jogadas"); `null` = não informado. */
  hoursPlayed: number | null;
  /** "Compartilhar no feed": se falso, o registro não aparece para os amigos. */
  sharedToFeed: boolean;
  /** Resenha contém spoilers → a UI esconde o texto até o toque. */
  containsSpoilers: boolean;
  /** Datas ISO 8601; `null` = não informada. */
  startedAt: string | null;
  finishedAt: string | null;
  /** Curtidas de OUTRAS pessoas. A curtida do usuário logado fica em `likedEntryIds`. */
  likesCount: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
}

/** Item da lista de desejos ("Quero jogar") do usuário logado. */
export interface WishlistItem {
  gameId: string;
  addedAt: string;
}

/** Lista de desejos do usuário logado + quando foi alterada ("Atualizada hoje"). */
export interface Wishlist {
  /** Do item mais recente para o mais antigo. */
  items: WishlistItem[];
  /** ISO 8601; `''` se a wishlist nunca foi alterada. */
  updatedAt: string;
}

/** Comentário numa atividade do diário (por enquanto só a API usa). */
export interface EntryComment {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

/** Lista personalizada (ex.: "Favoritos de todos os tempos"). */
export interface GameList {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  /** A ordem do array é a ordem da lista. */
  gameIds: string[];
  /** Pública (ícone de globo) ou privada (ícone de cadeado). */
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

/** ID reservado da lista virtual "Quero jogar" (a wishlist exibida como lista). */
export const WISHLIST_LIST_ID = 'wishlist';

// ---------------------------------------------------------------------------
// Entradas das funções do Contexto (o que a UI envia)
// ---------------------------------------------------------------------------

/**
 * Dados do modal "Registrar jogo".
 * Convenção para campos opcionais: `undefined` = não mexer; `null` = limpar.
 */
export interface DiaryEntryInput {
  gameId: string;
  status: GameStatus;
  platform: GamePlatform;
  /** Aceita `number` (ex.: vindo das estrelas) e normaliza para `Rating`. */
  rating?: number | null;
  review?: string;
  hoursPlayed?: number | null;
  sharedToFeed?: boolean;
  containsSpoilers?: boolean;
  startedAt?: string | null;
  finishedAt?: string | null;
}

/** Atualização parcial de um registro (o jogo de um registro não muda). */
export type DiaryEntryChanges = Partial<Omit<DiaryEntryInput, 'gameId'>>;

export interface GameListInput {
  title: string;
  description?: string;
  gameIds?: string[];
  isPublic?: boolean;
}

export type GameListChanges = Partial<Omit<GameListInput, 'gameIds'>>;

export interface SignUpInput {
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface ProfileChanges {
  name?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export type SocialProvider = 'google' | 'apple';

/**
 * Resultado padrão das ações do Contexto. Em vez de lançar exceções, as
 * funções devolvem `{ ok: false, error }` com uma mensagem pronta para
 * exibir num Alert.
 */
export type ActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };

// ---------------------------------------------------------------------------
// Respostas da API que não são entidades
// ---------------------------------------------------------------------------

/** Resposta de cadastro/login: token JWT + o usuário autenticado. */
export interface AuthResponse {
  token: string;
  user: User;
}

/**
 * Resposta ao salvar/editar um registro do diário. A wishlist vem junto
 * porque as regras de sincronização Diário ↔ Wishlist rodam no servidor,
 * na mesma transação do registro.
 */
export interface DiarySaveResponse {
  entry: DiaryEntry;
  wishlist: Wishlist;
}

/** Resposta ao remover um jogo da wishlist (regra 3: apaga o "Quero Jogar"). */
export interface WishlistRemoveResponse {
  wishlist: Wishlist;
  /** Id do registro "Quero Jogar" apagado junto, ou `null`. */
  removedEntryId: string | null;
}

export interface LikeResponse {
  liked: boolean;
  likesCount: number;
}

/** Corpo de erro padrão da API (toda resposta não-2xx). */
export interface ApiErrorBody {
  error: { code: string; message: string };
}
