/**
 * GameDexContext.tsx — Estado global do GameDex (React Context API).
 *
 * Responsabilidades:
 *  - Autenticação mockada: entrar com e-mail OU nome de usuário, criar conta,
 *    login social simulado (Google/Apple), "esqueci minha senha" e sair.
 *  - Catálogo de jogos e usuários (mock).
 *  - Diário: registros com status (Jogando, Concluído/Zerado, Abandonado,
 *    Quero Jogar), nota de 0.5 a 5 estrelas, resenha, plataforma, horas
 *    jogadas, datas e "Compartilhar no feed".
 *  - Social: feed "Seguindo" / "Para você" e curtidas nas atividades.
 *  - Lista de desejos ("Quero jogar") e listas personalizadas, incluindo
 *    listas de outras pessoas salvas pelo usuário.
 *
 * Arquitetura:
 *  - Toda mudança de estado passa por um REDUCER puro (`gameDexReducer`).
 *  - As funções públicas (saveDiaryEntry, toggleWishlist, ...) VALIDAM a
 *    entrada, montam a entidade completa e despacham uma ação. Elas devolvem
 *    um `ActionResult` ({ ok, data } | { ok, error }) em vez de lançar erros,
 *    para a UI exibir a mensagem num Alert.
 *  - O estado mais recente fica também em `stateRef`. Assim as funções são
 *    ESTÁVEIS (não mudam a cada render) e sempre leem o estado atualizado,
 *    mesmo quando chamadas em sequência no mesmo evento.
 *  - Dados "do usuário" (wishlist, listas salvas, curtidas) ficam indexados
 *    por userId, então uma conta nova começa vazia e não herda dados do demo.
 *
 * Regras de sincronização Diário ↔ Wishlist (estilo Letterboxd):
 *  1. Registrar (ou mudar o status para) "Quero Jogar" → entra na wishlist.
 *  2. Registrar (ou mudar o status para) Jogando/Concluído/Abandonado
 *     → sai da wishlist. Editar outros campos sem mudar o status não mexe nela.
 *  3. Remover um jogo da wishlist → apaga o registro "Quero Jogar" dele
 *     (se existir). Registros com outros status não são afetados.
 *  4. Adicionar à wishlist um jogo já concluído é permitido (ex.: rejogar).
 *
 * A wishlist também é exposta como uma lista VIRTUAL (id `WISHLIST_LIST_ID`,
 * título "Quero jogar", privada) para aparecer na aba Listas junto das
 * listas personalizadas, como no protótipo.
 *
 * Persistência: os dados vivem apenas em memória. Numa próxima etapa basta
 * salvar `state` no AsyncStorage ou trocar os mocks por uma API — a interface
 * pública do contexto não muda.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  DEMO_USER_ID,
  MOCK_DIARY_ENTRIES,
  MOCK_GAMES,
  MOCK_LISTS,
  MOCK_PASSWORDS,
  MOCK_SAVED_LIST_IDS,
  MOCK_USERS,
  MOCK_WISHLIST,
} from '../data/mocks';
import {
  GAME_STATUSES,
  PLATFORMS,
  WISHLIST_LIST_ID,
  type ActionResult,
  type DiaryEntry,
  type DiaryEntryChanges,
  type DiaryEntryInput,
  type Game,
  type GameList,
  type GameListChanges,
  type GameListInput,
  type GameStatus,
  type ProfileChanges,
  type SignUpInput,
  type SocialProvider,
  type User,
  type WishlistItem,
} from '../types';
import { normalizeRating } from '../utils/rating';

// ===========================================================================
// 1. CONSTANTES E HELPERS
// ===========================================================================

/** Limite de caracteres da resenha ("0 / 2.000" no protótipo). */
export const MAX_REVIEW_LENGTH = 2000;
export const MAX_LIST_TITLE_LENGTH = 80;
export const MAX_BIO_LENGTH = 160;
export const MAX_FAVORITE_GAMES = 4;
export const MAX_HOURS_PLAYED = 10000;
export const MIN_PASSWORD_LENGTH = 6;
/** Atraso artificial das ações de "rede", para a UI mostrar loading. */
const FAKE_NETWORK_DELAY_MS = 800;

const nowISO = () => new Date().toISOString();

/** IDs únicos o suficiente para dados locais (ex.: "d-lq2x9k-4f8a"). */
const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const ok = <T,>(data: T): ActionResult<T> => ({ ok: true, data });
const fail = <T = never,>(error: string): ActionResult<T> => ({ ok: false, error });

/** Remove acentos e caixa para buscas ("Pokémon" casa com "pokemon"). */
const normalizeText = (text: string) =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Ordena do mais recente para o mais antigo (datas ISO comparam como texto). */
const byMostRecent = <T extends { updatedAt: string }>(a: T, b: T) =>
  b.updatedAt.localeCompare(a.updatedAt);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9._]{3,20}$/;

const isValidISODate = (value: string) => !Number.isNaN(Date.parse(value));

// ---------------------------------------------------------------------------
// Regras do diário
// ---------------------------------------------------------------------------

/**
 * Aplica alterações sobre um registro do diário. Regras:
 *  - "Quero Jogar" nunca tem nota (rating vira null).
 *  - A nota é normalizada para 0.5–5 (de meia em meia) ou null.
 *  - Resenha salva sem espaços nas pontas; horas arredondadas em 1 casa.
 *  - Convenção dos campos: `undefined` mantém o valor, `null` limpa.
 *  - Ao virar "Jogando" sem data de início, preenche `startedAt` com agora;
 *    ao virar "Concluído" sem data de término, preenche `finishedAt`.
 */
function applyDiaryChanges(base: DiaryEntry, changes: DiaryEntryChanges, now: string): DiaryEntry {
  const status = changes.status ?? base.status;

  let rating = changes.rating !== undefined ? normalizeRating(changes.rating) : base.rating;
  if (status === 'quero_jogar') rating = null;

  const hoursPlayed =
    changes.hoursPlayed !== undefined
      ? changes.hoursPlayed === null
        ? null
        : Math.round(changes.hoursPlayed * 10) / 10
      : base.hoursPlayed;

  let startedAt = changes.startedAt !== undefined ? changes.startedAt : base.startedAt;
  let finishedAt = changes.finishedAt !== undefined ? changes.finishedAt : base.finishedAt;
  if (status === 'jogando' && startedAt === null && changes.startedAt === undefined) startedAt = now;
  if (status === 'zerado' && finishedAt === null && changes.finishedAt === undefined) finishedAt = now;

  return {
    ...base,
    status,
    rating,
    review: changes.review !== undefined ? changes.review.trim() : base.review,
    platform: changes.platform ?? base.platform,
    hoursPlayed,
    sharedToFeed: changes.sharedToFeed ?? base.sharedToFeed,
    containsSpoilers: changes.containsSpoilers ?? base.containsSpoilers,
    startedAt,
    finishedAt,
    updatedAt: now,
  };
}

/** Valida os campos de criação/edição de um registro. `null` = tudo certo. */
function validateDiaryChanges(game: Game, changes: DiaryEntryChanges): string | null {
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
    if (date != null && !isValidISODate(date)) return 'Data inválida.';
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

/** Valida e normaliza o título de uma lista. */
function validateListTitle(title: string): ActionResult<string> {
  const trimmed = title.trim();
  if (!trimmed) return fail('Dê um nome para a lista.');
  if (trimmed.length > MAX_LIST_TITLE_LENGTH) {
    return fail(`O nome pode ter no máximo ${MAX_LIST_TITLE_LENGTH} caracteres.`);
  }
  return ok(trimmed);
}

// ===========================================================================
// 2. ESTADO E REDUCER
// ===========================================================================

/** Wishlist de um usuário + quando foi alterada ("Atualizada hoje"). */
interface WishlistState {
  /** Do item mais recente para o mais antigo. */
  items: WishlistItem[];
  updatedAt: string;
}

const EMPTY_WISHLIST: WishlistState = { items: [], updatedAt: '' };

export interface GameDexState {
  /** `null` = ninguém logado → a navegação mostra a tela de Login. */
  currentUserId: string | null;
  users: User[];
  /** userId → senha (só para simular o login; nunca faça isso num app real). */
  passwords: Record<string, string>;
  games: Game[];
  diaryEntries: DiaryEntry[];
  lists: GameList[];
  /** userId → wishlist. */
  wishlists: Record<string, WishlistState>;
  /** userId → ids das listas de outras pessoas salvas. */
  savedListIds: Record<string, string[]>;
  /** userId → ids dos registros (atividades do feed) que a pessoa curtiu. */
  likedEntryIds: Record<string, string[]>;
}

const initialState: GameDexState = {
  currentUserId: null,
  users: MOCK_USERS,
  passwords: MOCK_PASSWORDS,
  games: MOCK_GAMES,
  diaryEntries: MOCK_DIARY_ENTRIES,
  lists: MOCK_LISTS,
  wishlists: {
    [DEMO_USER_ID]: {
      items: MOCK_WISHLIST,
      updatedAt: MOCK_WISHLIST.reduce((max, i) => (i.addedAt > max ? i.addedAt : max), ''),
    },
  },
  savedListIds: { [DEMO_USER_ID]: MOCK_SAVED_LIST_IDS },
  likedEntryIds: { [DEMO_USER_ID]: [] },
};

type GameDexAction =
  | { type: 'SIGN_IN'; userId: string }
  | { type: 'SIGN_OUT' }
  | { type: 'SIGN_UP'; user: User; password: string }
  /** Cria OU substitui (pelo id) um usuário já validado. */
  | { type: 'SAVE_USER'; user: User }
  /** Cria OU substitui (pelo id) um registro do diário já validado. */
  | { type: 'SAVE_DIARY_ENTRY'; entry: DiaryEntry }
  | { type: 'REMOVE_DIARY_ENTRY'; entryId: string }
  | { type: 'ADD_TO_WISHLIST'; userId: string; item: WishlistItem }
  | { type: 'REMOVE_FROM_WISHLIST'; userId: string; gameId: string; at: string }
  /** Cria OU substitui (pelo id) uma lista já validada. */
  | { type: 'SAVE_LIST'; list: GameList }
  | { type: 'DELETE_LIST'; listId: string }
  | { type: 'TOGGLE_ENTRY_LIKE'; userId: string; entryId: string }
  | { type: 'TOGGLE_SAVED_LIST'; userId: string; listId: string };

/** Troca um item num array pelo id, ou adiciona no início se não existir. */
function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id)
    ? items.map((i) => (i.id === item.id ? item : i))
    : [item, ...items];
}

/** Adiciona ou remove um valor de um array (toggle). */
function toggleInArray(values: string[], value: string): string[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/**
 * Regras 1 e 2: mantém a wishlist coerente com o novo status do registro.
 * Devolve o MESMO objeto quando nada muda, evitando renders desnecessários.
 */
function syncWishlistWithStatus(
  wishlist: WishlistState,
  gameId: string,
  status: GameStatus,
  now: string,
): WishlistState {
  const inWishlist = wishlist.items.some((item) => item.gameId === gameId);
  if (status === 'quero_jogar') {
    return inWishlist
      ? wishlist
      : { items: [{ gameId, addedAt: now }, ...wishlist.items], updatedAt: now };
  }
  return inWishlist
    ? { items: wishlist.items.filter((item) => item.gameId !== gameId), updatedAt: now }
    : wishlist;
}

/**
 * Reducer PURO: estado atual + ação → próximo estado, sem efeitos colaterais
 * (datas e IDs já chegam prontos na ação). Retorna o mesmo objeto quando nada muda.
 */
export function gameDexReducer(state: GameDexState, action: GameDexAction): GameDexState {
  switch (action.type) {
    case 'SIGN_IN':
      return { ...state, currentUserId: action.userId };

    case 'SIGN_OUT':
      return { ...state, currentUserId: null };

    case 'SIGN_UP':
      return {
        ...state,
        users: [...state.users, action.user],
        passwords: { ...state.passwords, [action.user.id]: action.password },
        currentUserId: action.user.id, // já entra logado após criar a conta
      };

    case 'SAVE_USER':
      return { ...state, users: upsertById(state.users, action.user) };

    case 'SAVE_DIARY_ENTRY': {
      const { entry } = action;
      const isSameGame = (e: DiaryEntry) =>
        e.id === entry.id || (e.userId === entry.userId && e.gameId === entry.gameId);

      // Remove a versão antiga e qualquer duplicata do par usuário+jogo,
      // garantindo "um registro por jogo por usuário".
      const previous = state.diaryEntries.find(isSameGame);
      const others = state.diaryEntries.filter((e) => !isSameGame(e));

      // Regras 1 e 2 só valem quando o registro é criado ou MUDA de status.
      const statusChanged = !previous || previous.status !== entry.status;
      const currentWishlist = state.wishlists[entry.userId] ?? EMPTY_WISHLIST;
      const nextWishlist = statusChanged
        ? syncWishlistWithStatus(currentWishlist, entry.gameId, entry.status, entry.updatedAt)
        : currentWishlist;

      return {
        ...state,
        diaryEntries: [entry, ...others],
        wishlists:
          nextWishlist === currentWishlist
            ? state.wishlists
            : { ...state.wishlists, [entry.userId]: nextWishlist },
      };
    }

    case 'REMOVE_DIARY_ENTRY': {
      const diaryEntries = state.diaryEntries.filter((e) => e.id !== action.entryId);
      if (diaryEntries.length === state.diaryEntries.length) return state;
      return { ...state, diaryEntries };
    }

    case 'ADD_TO_WISHLIST': {
      const wishlist = state.wishlists[action.userId] ?? EMPTY_WISHLIST;
      if (wishlist.items.some((i) => i.gameId === action.item.gameId)) return state;
      return {
        ...state,
        wishlists: {
          ...state.wishlists,
          [action.userId]: {
            items: [action.item, ...wishlist.items],
            updatedAt: action.item.addedAt,
          },
        },
      };
    }

    case 'REMOVE_FROM_WISHLIST': {
      const wishlist = state.wishlists[action.userId] ?? EMPTY_WISHLIST;
      const items = wishlist.items.filter((i) => i.gameId !== action.gameId);
      // Regra 3: sair da wishlist apaga o registro "Quero Jogar" do jogo.
      const diaryEntries = state.diaryEntries.filter(
        (e) =>
          !(e.userId === action.userId && e.gameId === action.gameId && e.status === 'quero_jogar'),
      );
      if (
        items.length === wishlist.items.length &&
        diaryEntries.length === state.diaryEntries.length
      ) {
        return state;
      }
      return {
        ...state,
        diaryEntries,
        wishlists: { ...state.wishlists, [action.userId]: { items, updatedAt: action.at } },
      };
    }

    case 'SAVE_LIST':
      return { ...state, lists: upsertById(state.lists, action.list) };

    case 'DELETE_LIST': {
      const lists = state.lists.filter((l) => l.id !== action.listId);
      if (lists.length === state.lists.length) return state;
      // Também some da aba "Salvas" de quem tinha salvado a lista.
      const savedListIds = Object.fromEntries(
        Object.entries(state.savedListIds).map(([uid, ids]) => [
          uid,
          ids.filter((id) => id !== action.listId),
        ]),
      );
      return { ...state, lists, savedListIds };
    }

    case 'TOGGLE_ENTRY_LIKE':
      return {
        ...state,
        likedEntryIds: {
          ...state.likedEntryIds,
          [action.userId]: toggleInArray(state.likedEntryIds[action.userId] ?? [], action.entryId),
        },
      };

    case 'TOGGLE_SAVED_LIST':
      return {
        ...state,
        savedListIds: {
          ...state.savedListIds,
          [action.userId]: toggleInArray(state.savedListIds[action.userId] ?? [], action.listId),
        },
      };

    default: {
      // Se uma nova ação for criada e não tratada, o TypeScript acusa aqui.
      const exhaustiveCheck: never = action;
      return exhaustiveCheck;
    }
  }
}

// ===========================================================================
// 3. CONTRATO PÚBLICO DO CONTEXTO
// ===========================================================================

export interface ProfileStats {
  /** Contagem por status. */
  jogando: number;
  zerado: number;
  abandonado: number;
  quero_jogar: number;
  /** "Jogos" no perfil: registros que não são "Quero Jogar". */
  gamesCount: number;
  /** "Resenhas" no perfil: registros com texto de resenha. */
  reviewsCount: number;
  followersCount: number;
  followingCount: number;
  /** Média das notas dadas (null se nunca avaliou). */
  averageRating: number | null;
}

export interface GameDexContextValue {
  // ---- Autenticação ----
  currentUser: User | null;
  isAuthenticated: boolean;
  /** `true` enquanto uma ação de "rede" (login, cadastro...) está em andamento. */
  isAuthenticating: boolean;
  /** Entra com e-mail OU nome de usuário (com ou sem "@"). */
  signIn: (identifier: string, password: string) => Promise<ActionResult<User>>;
  /** Cria a conta e já entra logado. */
  signUp: (input: SignUpInput) => Promise<ActionResult<User>>;
  /** Login social SIMULADO: entra com a conta de demonstração. */
  signInWithProvider: (provider: SocialProvider) => Promise<ActionResult<User>>;
  /** "Esqueci minha senha" simulado. `data` = e-mail para onde o link "foi". */
  requestPasswordReset: (identifier: string) => Promise<ActionResult<string>>;
  signOut: () => void;

  // ---- Perfil ----
  updateProfile: (changes: ProfileChanges) => ActionResult<User>;
  /** Define os até 4 "Jogos favoritos" do perfil (na ordem do array). */
  setFavoriteGames: (gameIds: string[]) => ActionResult<User>;

  // ---- Dados brutos ----
  games: Game[];
  users: User[];
  diaryEntries: DiaryEntry[];
  lists: GameList[];

  // ---- Dados derivados (prontos para as telas) ----
  /** Registros do usuário logado, do mais recente ao mais antigo. */
  myDiary: DiaryEntry[];
  /** "Continue jogando": registros com status Jogando. */
  continuePlaying: DiaryEntry[];
  /** "Último registro" do perfil (ignora "Quero Jogar" se houver outro). */
  lastEntry: DiaryEntry | undefined;
  /** Aba "Seguindo": atividades compartilhadas de quem o usuário segue. */
  followingFeed: DiaryEntry[];
  /** Aba "Para você": atividades da comunidade (quem o usuário não segue). */
  forYouFeed: DiaryEntry[];
  /** Jogos da wishlist, dos adicionados mais recentemente aos mais antigos. */
  wishlistGames: Game[];
  /** A wishlist no formato de lista ("Quero jogar", privada). */
  wishlistList: GameList | null;
  /** Listas personalizadas do usuário (sem a wishlist). */
  myLists: GameList[];
  /** Aba "Minhas listas": wishlist + listas personalizadas. */
  myCollections: GameList[];
  /** Aba "Salvas": listas de outras pessoas salvas pelo usuário. */
  savedLists: GameList[];
  /** "Em alta na comunidade": jogos com mais registros na semana. */
  trendingGames: Game[];
  /** Gêneros principais do catálogo, do mais comum ao menos comum. */
  genres: string[];
  /** Jogos favoritos do usuário logado, na ordem escolhida. */
  favoriteGames: Game[];
  /** Números do perfil (Jogos, Resenhas, Seguidores, Seguindo...). */
  myStats: ProfileStats;

  // ---- Consultas ----
  getGameById: (gameId: string) => Game | undefined;
  getUserById: (userId: string) => User | undefined;
  /** Aceita também `WISHLIST_LIST_ID` (devolve a lista virtual "Quero jogar"). */
  getListById: (listId: string) => GameList | undefined;
  /** Jogos de uma lista, na ordem da lista. */
  getListGames: (listId: string) => Game[];
  /** Registro do usuário logado para um jogo (para preencher o modal). */
  getMyEntryForGame: (gameId: string) => DiaryEntry | undefined;
  /** Registros de um jogo visíveis ao usuário (compartilhados + os próprios). */
  getEntriesForGame: (gameId: string) => DiaryEntry[];
  isInWishlist: (gameId: string) => boolean;
  /** Busca por título, estúdio ou gênero, ignorando acentos e maiúsculas. */
  searchGames: (query: string) => Game[];
  /** Busca pessoas por nome ou @usuário (exclui o próprio usuário). */
  searchUsers: (query: string) => User[];
  /** Busca listas públicas (e as próprias) pelo título. */
  searchLists: (query: string) => GameList[];

  // ---- Social ----
  isEntryLiked: (entryId: string) => boolean;
  /** Total de curtidas exibido (mock + a curtida do usuário logado). */
  getEntryLikes: (entry: DiaryEntry) => number;
  /** Curte/descurte uma atividade. `data` = curtida depois da ação? */
  toggleEntryLike: (entryId: string) => ActionResult<boolean>;

  // ---- Diário ----
  /**
   * Cria o registro do jogo ou, se o usuário já tiver um para esse jogo,
   * ATUALIZA o existente (mesclando os campos enviados). Usado pelo modal
   * "Registrar jogo".
   */
  saveDiaryEntry: (input: DiaryEntryInput) => ActionResult<DiaryEntry>;
  /** Atualiza parcialmente um registro existente (ex.: só as horas). */
  updateDiaryEntry: (entryId: string, changes: DiaryEntryChanges) => ActionResult<DiaryEntry>;
  removeDiaryEntry: (entryId: string) => ActionResult;

  // ---- Wishlist ----
  addToWishlist: (gameId: string) => ActionResult;
  removeFromWishlist: (gameId: string) => ActionResult;
  /** Alterna o jogo na wishlist. `data` = está na wishlist depois da ação? */
  toggleWishlist: (gameId: string) => ActionResult<boolean>;

  // ---- Listas ----
  createList: (input: GameListInput) => ActionResult<GameList>;
  updateList: (listId: string, changes: GameListChanges) => ActionResult<GameList>;
  deleteList: (listId: string) => ActionResult;
  /** Com `WISHLIST_LIST_ID`, equivale a `addToWishlist`. */
  addGameToList: (listId: string, gameId: string) => ActionResult;
  /** Com `WISHLIST_LIST_ID`, equivale a `removeFromWishlist`. */
  removeGameFromList: (listId: string, gameId: string) => ActionResult;
  isListSaved: (listId: string) => boolean;
  /** Salva/remove dos "Salvas" uma lista de OUTRA pessoa. `data` = salva depois? */
  toggleSavedList: (listId: string) => ActionResult<boolean>;
}

const GameDexContext = createContext<GameDexContextValue | null>(null);
GameDexContext.displayName = 'GameDexContext';

// ===========================================================================
// 4. PROVIDER
// ===========================================================================

export function GameDexProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameDexState>(initialState);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  /**
   * Cópia sempre atualizada do estado. Só é escrita por `dispatch`, que é o
   * ÚNICO caminho para alterar o estado — então ref e state nunca divergem.
   */
  const stateRef = useRef(state);

  /**
   * Calcula o próximo estado com o reducer, atualiza a ref imediatamente
   * (para chamadas seguintes no mesmo evento) e agenda o re-render.
   */
  const dispatch = useCallback((action: GameDexAction) => {
    const next = gameDexReducer(stateRef.current, action);
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
  }, []);

  /** Executa uma ação assíncrona marcando `isAuthenticating` durante ela. */
  const withLoading = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    setIsAuthenticating(true);
    try {
      return await task();
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  /** Encontra um usuário por e-mail ou @usuário (sem diferenciar maiúsculas). */
  const findUserByIdentifier = useCallback((identifier: string): User | undefined => {
    const id = identifier.trim().toLowerCase().replace(/^@/, '');
    if (!id) return undefined;
    return stateRef.current.users.find(
      (u) => u.email.toLowerCase() === id || u.username.toLowerCase() === id,
    );
  }, []);

  // -------------------------------------------------------------------------
  // Autenticação
  // -------------------------------------------------------------------------

  const signIn = useCallback(
    (identifier: string, password: string): Promise<ActionResult<User>> => {
      if (!identifier.trim() || !password) {
        return Promise.resolve(fail('Preencha e-mail/usuário e senha.'));
      }
      return withLoading(async () => {
        await wait(FAKE_NETWORK_DELAY_MS); // simula a latência de uma API
        const user = findUserByIdentifier(identifier);
        if (!user || stateRef.current.passwords[user.id] !== password) {
          return fail<User>('E-mail, usuário ou senha incorretos.');
        }
        dispatch({ type: 'SIGN_IN', userId: user.id });
        return ok(user);
      });
    },
    [dispatch, findUserByIdentifier, withLoading],
  );

  const signUp = useCallback(
    (input: SignUpInput): Promise<ActionResult<User>> => {
      const name = input.name.trim();
      const username = input.username.trim().toLowerCase().replace(/^@/, '');
      const email = input.email.trim().toLowerCase();

      if (!name) return Promise.resolve(fail('Informe seu nome.'));
      if (!USERNAME_REGEX.test(username)) {
        return Promise.resolve(
          fail('O nome de usuário deve ter de 3 a 20 caracteres: letras, números, "." ou "_".'),
        );
      }
      if (!EMAIL_REGEX.test(email)) return Promise.resolve(fail('Informe um e-mail válido.'));
      if (input.password.length < MIN_PASSWORD_LENGTH) {
        return Promise.resolve(
          fail(`A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`),
        );
      }

      return withLoading(async () => {
        await wait(FAKE_NETWORK_DELAY_MS);
        const { users } = stateRef.current;
        if (users.some((u) => u.email.toLowerCase() === email)) {
          return fail<User>('Já existe uma conta com esse e-mail.');
        }
        if (users.some((u) => u.username.toLowerCase() === username)) {
          return fail<User>('Esse nome de usuário já está em uso.');
        }
        const user: User = {
          id: createId('u'),
          name,
          username,
          email,
          avatarUrl: null,
          bio: '',
          followingIds: [],
          followersCount: 0,
          followingCount: 0,
          favoriteGameIds: [],
        };
        dispatch({ type: 'SIGN_UP', user, password: input.password });
        return ok(user);
      });
    },
    [dispatch, withLoading],
  );

  const signInWithProvider = useCallback(
    (_provider: SocialProvider): Promise<ActionResult<User>> =>
      withLoading(async () => {
        await wait(FAKE_NETWORK_DELAY_MS);
        const user = stateRef.current.users.find((u) => u.id === DEMO_USER_ID);
        if (!user) return fail<User>('Não foi possível entrar agora.');
        dispatch({ type: 'SIGN_IN', userId: user.id });
        return ok(user);
      }),
    [dispatch, withLoading],
  );

  const requestPasswordReset = useCallback(
    (identifier: string): Promise<ActionResult<string>> => {
      if (!identifier.trim()) {
        return Promise.resolve(fail('Digite seu e-mail ou usuário no campo acima.'));
      }
      return withLoading(async () => {
        await wait(FAKE_NETWORK_DELAY_MS);
        const user = findUserByIdentifier(identifier);
        if (!user) return fail<string>('Não encontramos uma conta com esses dados.');
        return ok(user.email);
      });
    },
    [findUserByIdentifier, withLoading],
  );

  const signOut = useCallback(() => dispatch({ type: 'SIGN_OUT' }), [dispatch]);

  // -------------------------------------------------------------------------
  // Perfil
  // -------------------------------------------------------------------------

  /** Usuário logado (lido da ref, sempre atualizado) ou erro. */
  const requireCurrentUser = useCallback((): ActionResult<User> => {
    const { currentUserId, users } = stateRef.current;
    const user = users.find((u) => u.id === currentUserId);
    return user ? ok(user) : fail('Faça login para continuar.');
  }, []);

  const updateProfile = useCallback(
    (changes: ProfileChanges): ActionResult<User> => {
      const me = requireCurrentUser();
      if (!me.ok) return me;

      const name = changes.name !== undefined ? changes.name.trim() : me.data.name;
      if (!name) return fail('O nome não pode ficar vazio.');
      const bio = changes.bio !== undefined ? changes.bio.trim() : me.data.bio;
      if (bio.length > MAX_BIO_LENGTH) {
        return fail(`A bio pode ter no máximo ${MAX_BIO_LENGTH} caracteres.`);
      }

      const user: User = {
        ...me.data,
        name,
        bio,
        avatarUrl: changes.avatarUrl !== undefined ? changes.avatarUrl : me.data.avatarUrl,
      };
      dispatch({ type: 'SAVE_USER', user });
      return ok(user);
    },
    [dispatch, requireCurrentUser],
  );

  const setFavoriteGames = useCallback(
    (gameIds: string[]): ActionResult<User> => {
      const me = requireCurrentUser();
      if (!me.ok) return me;

      const validIds = new Set(stateRef.current.games.map((g) => g.id));
      const unique = [...new Set(gameIds)].filter((id) => validIds.has(id));
      if (unique.length > MAX_FAVORITE_GAMES) {
        return fail(`Escolha no máximo ${MAX_FAVORITE_GAMES} jogos favoritos.`);
      }

      const user: User = { ...me.data, favoriteGameIds: unique };
      dispatch({ type: 'SAVE_USER', user });
      return ok(user);
    },
    [dispatch, requireCurrentUser],
  );

  // -------------------------------------------------------------------------
  // Diário
  // -------------------------------------------------------------------------

  const saveDiaryEntry = useCallback(
    (input: DiaryEntryInput): ActionResult<DiaryEntry> => {
      const { currentUserId, games, diaryEntries } = stateRef.current;
      if (!currentUserId) return fail('Faça login para registrar jogos.');

      const game = games.find((g) => g.id === input.gameId);
      if (!game) return fail('Jogo não encontrado.');

      const error = validateDiaryChanges(game, input);
      if (error) return fail(error);

      const now = nowISO();
      const existing = diaryEntries.find(
        (e) => e.userId === currentUserId && e.gameId === input.gameId,
      );

      // Registro "em branco" usado quando o jogo ainda não está no diário.
      const base: DiaryEntry = existing ?? {
        id: createId('d'),
        userId: currentUserId,
        gameId: game.id,
        status: input.status,
        rating: null,
        review: '',
        platform: input.platform,
        hoursPlayed: null,
        sharedToFeed: true,
        containsSpoilers: false,
        startedAt: null,
        finishedAt: null,
        likesCount: 0,
        commentsCount: 0,
        createdAt: now,
        updatedAt: now,
      };

      const entry = applyDiaryChanges(base, input, now);
      dispatch({ type: 'SAVE_DIARY_ENTRY', entry });
      return ok(entry);
    },
    [dispatch],
  );

  const updateDiaryEntry = useCallback(
    (entryId: string, changes: DiaryEntryChanges): ActionResult<DiaryEntry> => {
      const { currentUserId, games, diaryEntries } = stateRef.current;
      if (!currentUserId) return fail('Faça login para editar registros.');

      const current = diaryEntries.find((e) => e.id === entryId);
      if (!current) return fail('Registro não encontrado.');
      if (current.userId !== currentUserId) return fail('Você só pode editar os seus registros.');

      const game = games.find((g) => g.id === current.gameId);
      if (!game) return fail('Jogo não encontrado.');

      const error = validateDiaryChanges(game, changes);
      if (error) return fail(error);

      const entry = applyDiaryChanges(current, changes, nowISO());
      dispatch({ type: 'SAVE_DIARY_ENTRY', entry });
      return ok(entry);
    },
    [dispatch],
  );

  const removeDiaryEntry = useCallback(
    (entryId: string): ActionResult => {
      const { currentUserId, diaryEntries } = stateRef.current;
      const entry = diaryEntries.find((e) => e.id === entryId);
      if (!entry) return fail('Registro não encontrado.');
      if (entry.userId !== currentUserId) return fail('Você só pode remover os seus registros.');

      dispatch({ type: 'REMOVE_DIARY_ENTRY', entryId });
      return ok(undefined);
    },
    [dispatch],
  );

  // -------------------------------------------------------------------------
  // Social
  // -------------------------------------------------------------------------

  const toggleEntryLike = useCallback(
    (entryId: string): ActionResult<boolean> => {
      const { currentUserId, diaryEntries, likedEntryIds } = stateRef.current;
      if (!currentUserId) return fail('Faça login para curtir.');
      if (!diaryEntries.some((e) => e.id === entryId)) return fail('Atividade não encontrada.');

      const wasLiked = (likedEntryIds[currentUserId] ?? []).includes(entryId);
      dispatch({ type: 'TOGGLE_ENTRY_LIKE', userId: currentUserId, entryId });
      return ok(!wasLiked);
    },
    [dispatch],
  );

  // -------------------------------------------------------------------------
  // Wishlist
  // -------------------------------------------------------------------------

  const addToWishlist = useCallback(
    (gameId: string): ActionResult => {
      const { currentUserId, games } = stateRef.current;
      if (!currentUserId) return fail('Faça login para usar a lista de desejos.');
      if (!games.some((g) => g.id === gameId)) return fail('Jogo não encontrado.');

      dispatch({
        type: 'ADD_TO_WISHLIST',
        userId: currentUserId,
        item: { gameId, addedAt: nowISO() },
      });
      return ok(undefined);
    },
    [dispatch],
  );

  const removeFromWishlist = useCallback(
    (gameId: string): ActionResult => {
      const { currentUserId } = stateRef.current;
      if (!currentUserId) return fail('Faça login para usar a lista de desejos.');
      dispatch({ type: 'REMOVE_FROM_WISHLIST', userId: currentUserId, gameId, at: nowISO() });
      return ok(undefined);
    },
    [dispatch],
  );

  const toggleWishlist = useCallback(
    (gameId: string): ActionResult<boolean> => {
      const { currentUserId, wishlists } = stateRef.current;
      const items = currentUserId ? (wishlists[currentUserId]?.items ?? []) : [];
      const inWishlist = items.some((item) => item.gameId === gameId);
      const result = inWishlist ? removeFromWishlist(gameId) : addToWishlist(gameId);
      return result.ok ? ok(!inWishlist) : fail(result.error);
    },
    [addToWishlist, removeFromWishlist],
  );

  // -------------------------------------------------------------------------
  // Listas
  // -------------------------------------------------------------------------

  /** Busca uma lista personalizada e confirma que pertence ao usuário logado. */
  const getOwnedList = useCallback((listId: string): ActionResult<GameList> => {
    const { currentUserId, lists } = stateRef.current;
    if (!currentUserId) return fail('Faça login para gerenciar listas.');
    if (listId === WISHLIST_LIST_ID) return fail('A lista "Quero jogar" não pode ser editada.');
    const list = lists.find((l) => l.id === listId);
    if (!list) return fail('Lista não encontrada.');
    if (list.ownerId !== currentUserId) return fail('Você só pode editar as suas listas.');
    return ok(list);
  }, []);

  const createList = useCallback(
    (input: GameListInput): ActionResult<GameList> => {
      const { currentUserId, games } = stateRef.current;
      if (!currentUserId) return fail('Faça login para criar listas.');

      const title = validateListTitle(input.title);
      if (!title.ok) return title;

      // Mantém só jogos existentes e remove repetidos, preservando a ordem.
      const validIds = new Set(games.map((g) => g.id));
      const gameIds = [...new Set(input.gameIds ?? [])].filter((id) => validIds.has(id));

      const now = nowISO();
      const list: GameList = {
        id: createId('l'),
        ownerId: currentUserId,
        title: title.data,
        description: input.description?.trim() ?? '',
        gameIds,
        isPublic: input.isPublic ?? true,
        createdAt: now,
        updatedAt: now,
      };
      dispatch({ type: 'SAVE_LIST', list });
      return ok(list);
    },
    [dispatch],
  );

  const updateList = useCallback(
    (listId: string, changes: GameListChanges): ActionResult<GameList> => {
      const owned = getOwnedList(listId);
      if (!owned.ok) return owned;

      let title = owned.data.title;
      if (changes.title !== undefined) {
        const validated = validateListTitle(changes.title);
        if (!validated.ok) return validated;
        title = validated.data;
      }

      const list: GameList = {
        ...owned.data,
        title,
        description:
          changes.description !== undefined ? changes.description.trim() : owned.data.description,
        isPublic: changes.isPublic ?? owned.data.isPublic,
        updatedAt: nowISO(),
      };
      dispatch({ type: 'SAVE_LIST', list });
      return ok(list);
    },
    [dispatch, getOwnedList],
  );

  const deleteList = useCallback(
    (listId: string): ActionResult => {
      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);
      dispatch({ type: 'DELETE_LIST', listId });
      return ok(undefined);
    },
    [dispatch, getOwnedList],
  );

  const addGameToList = useCallback(
    (listId: string, gameId: string): ActionResult => {
      if (listId === WISHLIST_LIST_ID) return addToWishlist(gameId);

      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);
      if (!stateRef.current.games.some((g) => g.id === gameId)) return fail('Jogo não encontrado.');
      if (owned.data.gameIds.includes(gameId)) return ok(undefined); // já está: nada a fazer

      dispatch({
        type: 'SAVE_LIST',
        list: { ...owned.data, gameIds: [...owned.data.gameIds, gameId], updatedAt: nowISO() },
      });
      return ok(undefined);
    },
    [addToWishlist, dispatch, getOwnedList],
  );

  const removeGameFromList = useCallback(
    (listId: string, gameId: string): ActionResult => {
      if (listId === WISHLIST_LIST_ID) return removeFromWishlist(gameId);

      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);
      if (!owned.data.gameIds.includes(gameId)) return ok(undefined);

      dispatch({
        type: 'SAVE_LIST',
        list: {
          ...owned.data,
          gameIds: owned.data.gameIds.filter((id) => id !== gameId),
          updatedAt: nowISO(),
        },
      });
      return ok(undefined);
    },
    [dispatch, getOwnedList, removeFromWishlist],
  );

  const toggleSavedList = useCallback(
    (listId: string): ActionResult<boolean> => {
      const { currentUserId, lists, savedListIds } = stateRef.current;
      if (!currentUserId) return fail('Faça login para salvar listas.');
      const list = lists.find((l) => l.id === listId);
      if (!list) return fail('Lista não encontrada.');
      if (list.ownerId === currentUserId) return fail('Essa lista já é sua.');

      const wasSaved = (savedListIds[currentUserId] ?? []).includes(listId);
      if (!wasSaved && !list.isPublic) return fail('Essa lista é privada.');
      dispatch({ type: 'TOGGLE_SAVED_LIST', userId: currentUserId, listId });
      return ok(!wasSaved);
    },
    [dispatch],
  );

  // -------------------------------------------------------------------------
  // Dados derivados (recalculados só quando as fatias usadas mudam)
  // -------------------------------------------------------------------------

  const { currentUserId } = state;

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === currentUserId) ?? null,
    [state.users, currentUserId],
  );

  const gamesById = useMemo(() => new Map(state.games.map((g) => [g.id, g])), [state.games]);

  const myWishlist = (currentUserId && state.wishlists[currentUserId]) || EMPTY_WISHLIST;
  const myLikedIds = useMemo(
    () => new Set(currentUserId ? (state.likedEntryIds[currentUserId] ?? []) : []),
    [state.likedEntryIds, currentUserId],
  );
  const mySavedIds = useMemo(
    () => (currentUserId ? (state.savedListIds[currentUserId] ?? []) : []),
    [state.savedListIds, currentUserId],
  );

  const myDiary = useMemo(
    () => state.diaryEntries.filter((e) => e.userId === currentUserId).sort(byMostRecent),
    [state.diaryEntries, currentUserId],
  );

  const continuePlaying = useMemo(() => myDiary.filter((e) => e.status === 'jogando'), [myDiary]);

  const lastEntry = useMemo(
    () => myDiary.find((e) => e.status !== 'quero_jogar') ?? myDiary[0],
    [myDiary],
  );

  const followingFeed = useMemo(() => {
    const following = new Set(currentUser?.followingIds ?? []);
    return state.diaryEntries
      .filter((e) => e.sharedToFeed && following.has(e.userId))
      .sort(byMostRecent);
  }, [state.diaryEntries, currentUser]);

  const forYouFeed = useMemo(() => {
    const following = new Set(currentUser?.followingIds ?? []);
    return state.diaryEntries
      .filter((e) => e.sharedToFeed && e.userId !== currentUserId && !following.has(e.userId))
      .sort(byMostRecent);
  }, [state.diaryEntries, currentUser, currentUserId]);

  const wishlistGames = useMemo(
    () =>
      [...myWishlist.items]
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
        .map((item) => gamesById.get(item.gameId))
        .filter((g): g is Game => g !== undefined),
    [myWishlist, gamesById],
  );

  const wishlistList = useMemo<GameList | null>(() => {
    if (!currentUserId) return null;
    const oldest = myWishlist.items.reduce(
      (min, i) => (min === '' || i.addedAt < min ? i.addedAt : min),
      '',
    );
    return {
      id: WISHLIST_LIST_ID,
      ownerId: currentUserId,
      title: 'Quero jogar',
      description: 'Jogos que você quer jogar em breve.',
      gameIds: wishlistGames.map((g) => g.id),
      isPublic: false,
      createdAt: oldest || myWishlist.updatedAt,
      updatedAt: myWishlist.updatedAt || nowISO(),
    };
  }, [currentUserId, myWishlist, wishlistGames]);

  const myLists = useMemo(
    () => state.lists.filter((l) => l.ownerId === currentUserId).sort(byMostRecent),
    [state.lists, currentUserId],
  );

  const myCollections = useMemo(
    () => (wishlistList ? [wishlistList, ...myLists] : myLists),
    [wishlistList, myLists],
  );

  const savedLists = useMemo(
    () =>
      mySavedIds
        .map((id) => state.lists.find((l) => l.id === id))
        .filter((l): l is GameList => l !== undefined),
    [mySavedIds, state.lists],
  );

  const trendingGames = useMemo(
    () => [...state.games].sort((a, b) => b.weeklyLogs - a.weeklyLogs),
    [state.games],
  );

  const genres = useMemo(() => {
    const counts = new Map<string, number>();
    for (const game of state.games) {
      for (const genre of game.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([genre]) => genre);
  }, [state.games]);

  const favoriteGames = useMemo(
    () =>
      (currentUser?.favoriteGameIds ?? [])
        .map((id) => gamesById.get(id))
        .filter((g): g is Game => g !== undefined),
    [currentUser, gamesById],
  );

  const myStats = useMemo<ProfileStats>(() => {
    const stats: ProfileStats = {
      jogando: 0,
      zerado: 0,
      abandonado: 0,
      quero_jogar: 0,
      gamesCount: 0,
      reviewsCount: 0,
      followersCount: currentUser?.followersCount ?? 0,
      followingCount: currentUser?.followingCount ?? 0,
      averageRating: null,
    };
    let ratingSum = 0;
    let ratedCount = 0;
    for (const entry of myDiary) {
      stats[entry.status] += 1;
      if (entry.status !== 'quero_jogar') stats.gamesCount += 1;
      if (entry.review.length > 0) stats.reviewsCount += 1;
      if (entry.rating != null) {
        ratingSum += entry.rating;
        ratedCount += 1;
      }
    }
    stats.averageRating = ratedCount > 0 ? Math.round((ratingSum / ratedCount) * 10) / 10 : null;
    return stats;
  }, [myDiary, currentUser]);

  // -------------------------------------------------------------------------
  // Consultas (dependem do estado renderizado)
  // -------------------------------------------------------------------------

  const getGameById = useCallback((gameId: string) => gamesById.get(gameId), [gamesById]);

  const getUserById = useCallback(
    (userId: string) => state.users.find((u) => u.id === userId),
    [state.users],
  );

  const getListById = useCallback(
    (listId: string) =>
      listId === WISHLIST_LIST_ID
        ? (wishlistList ?? undefined)
        : state.lists.find((l) => l.id === listId),
    [state.lists, wishlistList],
  );

  const getListGames = useCallback(
    (listId: string) =>
      (getListById(listId)?.gameIds ?? [])
        .map((id) => gamesById.get(id))
        .filter((g): g is Game => g !== undefined),
    [getListById, gamesById],
  );

  const getMyEntryForGame = useCallback(
    (gameId: string) =>
      currentUserId
        ? state.diaryEntries.find((e) => e.userId === currentUserId && e.gameId === gameId)
        : undefined,
    [currentUserId, state.diaryEntries],
  );

  const getEntriesForGame = useCallback(
    (gameId: string) =>
      state.diaryEntries
        .filter((e) => e.gameId === gameId && (e.sharedToFeed || e.userId === currentUserId))
        .sort(byMostRecent),
    [state.diaryEntries, currentUserId],
  );

  const isInWishlist = useCallback(
    (gameId: string) => myWishlist.items.some((item) => item.gameId === gameId),
    [myWishlist],
  );

  const searchGames = useCallback(
    (query: string) => {
      const q = normalizeText(query);
      if (!q) return state.games;
      return state.games.filter((g) =>
        [g.title, g.developer, g.publisher, ...g.genres].some((field) =>
          normalizeText(field).includes(q),
        ),
      );
    },
    [state.games],
  );

  const searchUsers = useCallback(
    (query: string) => {
      const q = normalizeText(query).replace(/^@/, '');
      if (!q) return [];
      return state.users.filter(
        (u) =>
          u.id !== currentUserId &&
          (normalizeText(u.name).includes(q) || normalizeText(u.username).includes(q)),
      );
    },
    [state.users, currentUserId],
  );

  const searchLists = useCallback(
    (query: string) => {
      const q = normalizeText(query);
      if (!q) return [];
      return state.lists.filter(
        (l) =>
          (l.isPublic || l.ownerId === currentUserId) && normalizeText(l.title).includes(q),
      );
    },
    [state.lists, currentUserId],
  );

  const isEntryLiked = useCallback((entryId: string) => myLikedIds.has(entryId), [myLikedIds]);

  const getEntryLikes = useCallback(
    (entry: DiaryEntry) => entry.likesCount + (myLikedIds.has(entry.id) ? 1 : 0),
    [myLikedIds],
  );

  const isListSaved = useCallback((listId: string) => mySavedIds.includes(listId), [mySavedIds]);

  // -------------------------------------------------------------------------
  // Valor exposto — memorizado para não re-renderizar consumidores à toa
  // -------------------------------------------------------------------------

  const value = useMemo<GameDexContextValue>(
    () => ({
      currentUser,
      isAuthenticated: currentUser !== null,
      isAuthenticating,
      signIn,
      signUp,
      signInWithProvider,
      requestPasswordReset,
      signOut,

      updateProfile,
      setFavoriteGames,

      games: state.games,
      users: state.users,
      diaryEntries: state.diaryEntries,
      lists: state.lists,

      myDiary,
      continuePlaying,
      lastEntry,
      followingFeed,
      forYouFeed,
      wishlistGames,
      wishlistList,
      myLists,
      myCollections,
      savedLists,
      trendingGames,
      genres,
      favoriteGames,
      myStats,

      getGameById,
      getUserById,
      getListById,
      getListGames,
      getMyEntryForGame,
      getEntriesForGame,
      isInWishlist,
      searchGames,
      searchUsers,
      searchLists,

      isEntryLiked,
      getEntryLikes,
      toggleEntryLike,

      saveDiaryEntry,
      updateDiaryEntry,
      removeDiaryEntry,

      addToWishlist,
      removeFromWishlist,
      toggleWishlist,

      createList,
      updateList,
      deleteList,
      addGameToList,
      removeGameFromList,
      isListSaved,
      toggleSavedList,
    }),
    [
      currentUser,
      isAuthenticating,
      signIn,
      signUp,
      signInWithProvider,
      requestPasswordReset,
      signOut,
      updateProfile,
      setFavoriteGames,
      state.games,
      state.users,
      state.diaryEntries,
      state.lists,
      myDiary,
      continuePlaying,
      lastEntry,
      followingFeed,
      forYouFeed,
      wishlistGames,
      wishlistList,
      myLists,
      myCollections,
      savedLists,
      trendingGames,
      genres,
      favoriteGames,
      myStats,
      getGameById,
      getUserById,
      getListById,
      getListGames,
      getMyEntryForGame,
      getEntriesForGame,
      isInWishlist,
      searchGames,
      searchUsers,
      searchLists,
      isEntryLiked,
      getEntryLikes,
      toggleEntryLike,
      saveDiaryEntry,
      updateDiaryEntry,
      removeDiaryEntry,
      addToWishlist,
      removeFromWishlist,
      toggleWishlist,
      createList,
      updateList,
      deleteList,
      addGameToList,
      removeGameFromList,
      isListSaved,
      toggleSavedList,
    ],
  );

  return <GameDexContext.Provider value={value}>{children}</GameDexContext.Provider>;
}

// ===========================================================================
// 5. HOOK DE ACESSO
// ===========================================================================

/**
 * Acessa o estado global do GameDex.
 *
 * @example
 * const { continuePlaying, saveDiaryEntry } = useGameDex();
 * const result = saveDiaryEntry({ gameId: 'g4', status: 'zerado', rating: 4.5, platform: 'PC' });
 * if (!result.ok) Alert.alert('Ops', result.error);
 */
export function useGameDex(): GameDexContextValue {
  const context = useContext(GameDexContext);
  if (!context) {
    throw new Error('useGameDex deve ser usado dentro de <GameDexProvider>.');
  }
  return context;
}
