/**
 * GameDexContext.tsx — Estado global do GameDex (React Context API).
 *
 * O contexto é o CLIENTE da API REST do GameDex (server/, Node + Express +
 * Prisma + PostgreSQL). As telas continuam falando só com ele; quem conversa
 * com o servidor é a camada src/services (axios + token JWT no SecureStore).
 *
 * Responsabilidades:
 *  - Autenticação real: entrar com e-mail OU nome de usuário, criar conta,
 *    login social simulado pelo servidor (Google/Apple), "esqueci minha
 *    senha" e sair. O token JWT fica no SecureStore e a sessão é RESTAURADA
 *    ao abrir o app (`isRestoringSession`). Um 401 em qualquer chamada
 *    (token expirado/inválido) encerra a sessão e volta para o Login.
 *  - Carregar do servidor, em paralelo, tudo o que as telas exibem: catálogo
 *    de jogos, usuários, diário (registros visíveis), listas, wishlist,
 *    listas salvas e curtidas. `refresh()` recarrega tudo (puxar para atualizar).
 *  - Diário: registros com status (Jogando, Concluído/Zerado, Abandonado,
 *    Quero Jogar), nota de 0.5 a 5 estrelas, resenha, plataforma, horas
 *    jogadas, datas e "Compartilhar no feed".
 *  - Social: feed "Seguindo" / "Para você", curtidas e seguir pessoas.
 *  - Lista de desejos ("Quero jogar") e listas personalizadas, incluindo
 *    listas de outras pessoas salvas pelo usuário.
 *
 * Arquitetura:
 *  - Toda mudança de estado passa por um REDUCER puro (`gameDexReducer`).
 *  - As ações públicas (saveDiaryEntry, toggleWishlist, ...) são ASSÍNCRONAS:
 *      1. validam a entrada localmente (resposta instantânea, sem rede);
 *      2. chamam a API;
 *      3. despacham a entidade DEVOLVIDA PELO SERVIDOR (ids, datas e médias
 *         oficiais). Se a API falhar, nada muda no estado local.
 *    Elas devolvem `Promise<ActionResult>` ({ ok, data } | { ok, error }) em
 *    vez de lançar erros, para a UI exibir a mensagem num Alert. As mensagens
 *    de erro do servidor já vêm em português (as mesmas regras daqui).
 *  - Única ação OTIMISTA: curtir (o coração muda na hora e volta se falhar).
 *  - O estado mais recente fica também em `stateRef`. Assim as funções são
 *    ESTÁVEIS (não mudam a cada render) e sempre leem o estado atualizado.
 *  - `sessionEpochRef` conta as sessões: a resposta de uma chamada iniciada
 *    antes de sair/entrar de novo é descartada, para não "vazar" dados de
 *    uma conta para outra.
 *
 * Regras de sincronização Diário ↔ Wishlist (estilo Letterboxd) — aplicadas
 * pelo SERVIDOR, numa única transação; o app só recebe a wishlist atualizada:
 *  1. Registrar (ou mudar o status para) "Quero Jogar" → entra na wishlist.
 *  2. Registrar (ou mudar o status para) Jogando/Concluído/Abandonado
 *     → sai da wishlist. Editar outros campos sem mudar o status não mexe nela.
 *  3. Remover um jogo da wishlist → apaga o registro "Quero Jogar" dele
 *     (se existir). Registros com outros status não são afetados.
 *  4. Adicionar à wishlist um jogo já concluído é permitido (ex.: rejogar).
 *
 * A wishlist também é exposta como uma lista VIRTUAL (id `WISHLIST_LIST_ID`,
 * título "Quero jogar", privada) para aparecer na aba Listas junto das
 * listas personalizadas, como no protótipo. Ela é um conceito só do app: as
 * ações com esse id viram chamadas a /me/wishlist.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { api, ApiError, clearToken, getErrorMessage, getToken, http, saveToken } from '../services';
import {
  GAME_STATUSES,
  PLATFORMS,
  WISHLIST_LIST_ID,
  type ActionResult,
  type AuthResponse,
  type DiaryEntry,
  type DiaryEntryChanges,
  type DiaryEntryInput,
  type Game,
  type GameList,
  type GameListChanges,
  type GameListInput,
  type ProfileChanges,
  type SignUpInput,
  type SocialProvider,
  type User,
  type Wishlist,
} from '../types';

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

/** Resposta que chegou depois de a sessão mudar (saiu/entrou com outra conta). */
const SESSION_CHANGED_MESSAGE = 'Sua sessão mudou. Tente novamente.';

const nowISO = () => new Date().toISOString();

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
// Validações locais (feedback instantâneo; o servidor valida de novo)
// ---------------------------------------------------------------------------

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

const EMPTY_WISHLIST: Wishlist = { items: [], updatedAt: '' };

/**
 * Tudo o que vem do servidor ao entrar (ou no `refresh`). Os dados "do
 * usuário" (wishlist, salvas, curtidas) são SEMPRE do usuário logado — o
 * servidor só devolve os da conta do token.
 */
interface SessionData {
  currentUser: User;
  users: User[];
  games: Game[];
  diaryEntries: DiaryEntry[];
  lists: GameList[];
  wishlist: Wishlist;
  savedListIds: string[];
  likedEntryIds: string[];
}

export interface GameDexState {
  /** `null` = ninguém logado → a navegação mostra a tela de Login. */
  currentUserId: string | null;
  users: User[];
  games: Game[];
  /** Registros visíveis ao usuário: compartilhados no feed + os próprios. */
  diaryEntries: DiaryEntry[];
  /** Listas visíveis: públicas + as próprias. */
  lists: GameList[];
  /** Wishlist do usuário logado. */
  wishlist: Wishlist;
  /** Ids das listas de outras pessoas salvas pelo usuário logado. */
  savedListIds: string[];
  /** Ids dos registros (atividades do feed) que o usuário logado curtiu. */
  likedEntryIds: string[];
}

/** Estado vazio: nada é carregado antes do login (os dados vêm da API). */
const initialState: GameDexState = {
  currentUserId: null,
  users: [],
  games: [],
  diaryEntries: [],
  lists: [],
  wishlist: EMPTY_WISHLIST,
  savedListIds: [],
  likedEntryIds: [],
};

type GameDexAction =
  /** Entrou ou recarregou: substitui tudo pelos dados do servidor. */
  | { type: 'LOAD_SESSION'; data: SessionData }
  | { type: 'SIGN_OUT' }
  /** Cria OU substitui (pelo id) um usuário devolvido pela API. */
  | { type: 'SAVE_USER'; user: User }
  /** Cria OU substitui um registro devolvido pela API (+ a wishlist sincronizada). */
  | { type: 'SAVE_DIARY_ENTRY'; entry: DiaryEntry; wishlist?: Wishlist }
  | { type: 'REMOVE_DIARY_ENTRY'; entryId: string }
  /** Nova wishlist; `removedEntryId` = registro "Quero Jogar" apagado junto (regra 3). */
  | { type: 'SET_WISHLIST'; wishlist: Wishlist; removedEntryId?: string | null }
  /** Cria OU substitui (pelo id) uma lista devolvida pela API. */
  | { type: 'SAVE_LIST'; list: GameList }
  | { type: 'DELETE_LIST'; listId: string }
  | { type: 'SET_SAVED_LISTS'; listIds: string[] }
  | { type: 'SET_ENTRY_LIKED'; entryId: string; liked: boolean };

/** Troca um item num array pelo id, ou adiciona no início se não existir. */
function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((i) => i.id === item.id)
    ? items.map((i) => (i.id === item.id ? item : i))
    : [item, ...items];
}

/**
 * Reducer PURO: estado atual + ação → próximo estado, sem efeitos colaterais
 * (as entidades já chegam prontas da API). Retorna o mesmo objeto quando nada muda.
 */
export function gameDexReducer(state: GameDexState, action: GameDexAction): GameDexState {
  switch (action.type) {
    case 'LOAD_SESSION': {
      const { data } = action;
      return {
        currentUserId: data.currentUser.id,
        // O próprio usuário vem de /me (com e-mail); na lista geral o e-mail
        // dos outros vem vazio por privacidade.
        users: upsertById(data.users, data.currentUser),
        games: data.games,
        diaryEntries: data.diaryEntries,
        lists: data.lists,
        wishlist: data.wishlist,
        savedListIds: data.savedListIds,
        likedEntryIds: data.likedEntryIds,
      };
    }

    case 'SIGN_OUT':
      // Descarta tudo: a próxima conta não pode ver dados da anterior.
      return initialState;

    case 'SAVE_USER':
      return { ...state, users: upsertById(state.users, action.user) };

    case 'SAVE_DIARY_ENTRY': {
      const { entry } = action;
      const isSameGame = (e: DiaryEntry) =>
        e.id === entry.id || (e.userId === entry.userId && e.gameId === entry.gameId);
      // Remove a versão antiga e qualquer duplicata do par usuário+jogo,
      // garantindo "um registro por jogo por usuário" também na memória.
      const others = state.diaryEntries.filter((e) => !isSameGame(e));
      return {
        ...state,
        diaryEntries: [entry, ...others],
        wishlist: action.wishlist ?? state.wishlist,
      };
    }

    case 'REMOVE_DIARY_ENTRY': {
      const diaryEntries = state.diaryEntries.filter((e) => e.id !== action.entryId);
      if (diaryEntries.length === state.diaryEntries.length) return state;
      return { ...state, diaryEntries };
    }

    case 'SET_WISHLIST': {
      const { removedEntryId } = action;
      return {
        ...state,
        wishlist: action.wishlist,
        diaryEntries: removedEntryId
          ? state.diaryEntries.filter((e) => e.id !== removedEntryId)
          : state.diaryEntries,
      };
    }

    case 'SAVE_LIST':
      return { ...state, lists: upsertById(state.lists, action.list) };

    case 'DELETE_LIST': {
      const lists = state.lists.filter((l) => l.id !== action.listId);
      if (lists.length === state.lists.length) return state;
      // Também some da aba "Salvas" (no servidor a exclusão é em cascata).
      return {
        ...state,
        lists,
        savedListIds: state.savedListIds.filter((id) => id !== action.listId),
      };
    }

    case 'SET_SAVED_LISTS':
      return { ...state, savedListIds: action.listIds };

    case 'SET_ENTRY_LIKED': {
      const isLiked = state.likedEntryIds.includes(action.entryId);
      if (isLiked === action.liked) return state;
      return {
        ...state,
        likedEntryIds: action.liked
          ? [...state.likedEntryIds, action.entryId]
          : state.likedEntryIds.filter((id) => id !== action.entryId),
      };
    }

    default: {
      // Se uma nova ação for criada e não tratada, o TypeScript acusa aqui.
      const exhaustiveCheck: never = action;
      return exhaustiveCheck;
    }
  }
}

/**
 * Busca do servidor, EM PARALELO, tudo o que o app precisa para a sessão.
 * Se qualquer chamada falhar, a promessa rejeita com um `ApiError`.
 */
async function fetchSessionData(): Promise<SessionData> {
  const [currentUser, users, games, diaryEntries, lists, wishlist, savedListIds, likedEntryIds] =
    await Promise.all([
      api.me.get(),
      api.users.list(),
      api.games.list(),
      api.diary.list(),
      api.lists.list(),
      api.me.getWishlist(),
      api.me.getSavedLists(),
      api.me.getLikedEntries(),
    ]);
  return { currentUser, users, games, diaryEntries, lists, wishlist, savedListIds, likedEntryIds };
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
  /**
   * `true` ao abrir o app, enquanto o token salvo é conferido e os dados
   * carregados. A navegação mostra só o fundo escuro nesse tempo, para não
   * "piscar" a tela de Login de quem já estava logado.
   */
  isRestoringSession: boolean;
  /**
   * Erro ao restaurar a sessão salva (servidor fora do ar, sem rede, 5xx...).
   * O token continua salvo; o Login mostra a mensagem e um "Tentar novamente".
   * `null` se não houve erro (ou se o token era inválido: aí é só logar de novo).
   */
  restoreError: string | null;
  /** Tenta de novo restaurar a sessão com o token salvo (depois de um `restoreError`). */
  retryRestore: () => Promise<void>;
  /** `true` enquanto uma ação de autenticação (login, cadastro...) está em andamento. */
  isAuthenticating: boolean;
  /** Entra com e-mail OU nome de usuário (com ou sem "@"). */
  signIn: (identifier: string, password: string) => Promise<ActionResult<User>>;
  /** Cria a conta e já entra logado. */
  signUp: (input: SignUpInput) => Promise<ActionResult<User>>;
  /** Login social SIMULADO pelo servidor: entra com a conta de demonstração. */
  signInWithProvider: (provider: SocialProvider) => Promise<ActionResult<User>>;
  /** "Esqueci minha senha" simulado. `data` = e-mail (mascarado) para onde o link "foi". */
  requestPasswordReset: (identifier: string) => Promise<ActionResult<string>>;
  /** Apaga o token salvo e limpa todos os dados da memória. */
  signOut: () => void;
  /** Recarrega do servidor todos os dados da sessão (puxar para atualizar). */
  refresh: () => Promise<ActionResult>;

  // ---- Perfil ----
  updateProfile: (changes: ProfileChanges) => Promise<ActionResult<User>>;
  /** Define os até 4 "Jogos favoritos" do perfil (na ordem do array). */
  setFavoriteGames: (gameIds: string[]) => Promise<ActionResult<User>>;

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
  /** Total de curtidas exibido (curtidas dos outros + a do usuário logado). */
  getEntryLikes: (entry: DiaryEntry) => number;
  /** Curte/descurte uma atividade (otimista). `data` = curtida depois da ação? */
  toggleEntryLike: (entryId: string) => Promise<ActionResult<boolean>>;
  /** O usuário logado segue essa pessoa? */
  isFollowing: (userId: string) => boolean;
  /** Segue/deixa de seguir uma pessoa. `data` = seguindo depois da ação? */
  toggleFollow: (userId: string) => Promise<ActionResult<boolean>>;

  // ---- Diário ----
  /**
   * Cria o registro do jogo ou, se o usuário já tiver um para esse jogo,
   * ATUALIZA o existente (mesclando os campos enviados). Usado pelo modal
   * "Registrar jogo". A wishlist volta sincronizada do servidor.
   */
  saveDiaryEntry: (input: DiaryEntryInput) => Promise<ActionResult<DiaryEntry>>;
  /** Atualiza parcialmente um registro existente (ex.: só as horas). */
  updateDiaryEntry: (
    entryId: string,
    changes: DiaryEntryChanges,
  ) => Promise<ActionResult<DiaryEntry>>;
  removeDiaryEntry: (entryId: string) => Promise<ActionResult>;

  // ---- Wishlist ----
  addToWishlist: (gameId: string) => Promise<ActionResult>;
  removeFromWishlist: (gameId: string) => Promise<ActionResult>;
  /** Alterna o jogo na wishlist. `data` = está na wishlist depois da ação? */
  toggleWishlist: (gameId: string) => Promise<ActionResult<boolean>>;

  // ---- Listas ----
  createList: (input: GameListInput) => Promise<ActionResult<GameList>>;
  updateList: (listId: string, changes: GameListChanges) => Promise<ActionResult<GameList>>;
  deleteList: (listId: string) => Promise<ActionResult>;
  /** Com `WISHLIST_LIST_ID`, equivale a `addToWishlist`. */
  addGameToList: (listId: string, gameId: string) => Promise<ActionResult>;
  /** Com `WISHLIST_LIST_ID`, equivale a `removeFromWishlist`. */
  removeGameFromList: (listId: string, gameId: string) => Promise<ActionResult>;
  isListSaved: (listId: string) => boolean;
  /** Salva/remove dos "Salvas" uma lista de OUTRA pessoa. `data` = salva depois? */
  toggleSavedList: (listId: string) => Promise<ActionResult<boolean>>;
}

const GameDexContext = createContext<GameDexContextValue | null>(null);
GameDexContext.displayName = 'GameDexContext';

// ===========================================================================
// 4. PROVIDER
// ===========================================================================

export function GameDexProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameDexState>(initialState);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [isRestoringSession, setIsRestoringSession] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  /** Evita setState depois que o Provider foi desmontado. */
  const mountedRef = useRef(true);
  /** Número da última tentativa de restaurar a sessão (só a mais recente atualiza a tela). */
  const restoreRunRef = useRef(0);

  /**
   * Cópia sempre atualizada do estado. Só é escrita por `dispatch`, que é o
   * ÚNICO caminho para alterar o estado — então ref e state nunca divergem.
   */
  const stateRef = useRef(state);

  /**
   * Número da sessão atual. Muda ao entrar e ao sair; uma resposta que chega
   * com o número antigo pertence a outra sessão e é ignorada.
   */
  const sessionEpochRef = useRef(0);

  /** Registros com curtida a caminho do servidor (evita toques repetidos). */
  const pendingLikesRef = useRef(new Set<string>());

  /**
   * Registros curtidos/descurtidos desde o início do último `refresh`: o valor
   * local deles vale mais que o snapshot (que pode ter sido lido antes).
   */
  const touchedLikesRef = useRef(new Set<string>());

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

  /**
   * Executa uma chamada à API e converte o resultado em `ActionResult`:
   * exceções viram `fail(mensagem em português)` e respostas que chegam
   * depois de a sessão mudar são descartadas.
   */
  const callApi = useCallback(
    async <T,>(task: () => Promise<T>): Promise<ActionResult<T>> => {
      const epoch = sessionEpochRef.current;
      try {
        const data = await task();
        if (epoch !== sessionEpochRef.current) return fail<T>(SESSION_CHANGED_MESSAGE);
        return ok(data);
      } catch (error) {
        return fail<T>(getErrorMessage(error));
      }
    },
    [],
  );

  /** Executa uma ação assíncrona marcando `isAuthenticating` durante ela. */
  const withLoading = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    setIsAuthenticating(true);
    try {
      return await task();
    } finally {
      setIsAuthenticating(false);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Sessão
  // -------------------------------------------------------------------------

  /** Encerra a sessão: novo "número", apaga o token e limpa a memória. */
  const endSession = useCallback(() => {
    sessionEpochRef.current += 1;
    pendingLikesRef.current.clear();
    touchedLikesRef.current.clear();
    setRestoreError(null);
    void clearToken();
    dispatch({ type: 'SIGN_OUT' });
  }, [dispatch]);

  /**
   * Abre uma sessão com o token recebido: salva no SecureStore, carrega os
   * dados e só então marca o usuário como logado (a navegação troca de tela).
   */
  const startSession = useCallback(
    async (token: string): Promise<ActionResult<User>> => {
      await saveToken(token);
      setRestoreError(null);
      sessionEpochRef.current += 1;
      const epoch = sessionEpochRef.current;
      try {
        const data = await fetchSessionData();
        if (epoch !== sessionEpochRef.current) return fail(SESSION_CHANGED_MESSAGE);
        dispatch({ type: 'LOAD_SESSION', data });
        return ok(data.currentUser);
      } catch (error) {
        // Logou mas não conseguiu carregar: não deixa um token "meio usado".
        if (epoch === sessionEpochRef.current) await clearToken();
        return fail(getErrorMessage(error));
      }
    },
    [dispatch],
  );

  /** Fluxo comum de login/cadastro: chama a API e abre a sessão com o token. */
  const authenticate = useCallback(
    (request: () => Promise<AuthResponse>): Promise<ActionResult<User>> =>
      withLoading(async () => {
        try {
          const { token } = await request();
          return await startSession(token);
        } catch (error) {
          return fail<User>(getErrorMessage(error));
        }
      }),
    [startSession, withLoading],
  );

  /**
   * Há um token salvo? Então tenta restaurar a sessão. Chamada ao abrir o app
   * e pelo "Tentar novamente" do Login (`retryRestore`).
   *  - Token inválido (401): o aviso de 401 (abaixo) já limpou a sessão → Login.
   *  - Servidor fora do ar, sem rede, 5xx...: mantém o token e expõe
   *    `restoreError` para o Login mostrar o motivo e permitir tentar de novo.
   */
  const restoreSession = useCallback(async () => {
    const run = ++restoreRunRef.current;
    const isLatest = () => mountedRef.current && run === restoreRunRef.current;
    setRestoreError(null);
    try {
      const token = await getToken();
      if (!token) return;
      sessionEpochRef.current += 1;
      const epoch = sessionEpochRef.current;
      try {
        const data = await fetchSessionData();
        if (isLatest() && epoch === sessionEpochRef.current) {
          dispatch({ type: 'LOAD_SESSION', data });
        }
      } catch (error) {
        // Sessão mudou nesse meio-tempo (login manual, 401...): ignora.
        if (!isLatest() || epoch !== sessionEpochRef.current) return;
        if (!(error instanceof ApiError && error.status === 401)) {
          setRestoreError(getErrorMessage(error));
        }
      }
    } catch {
      // Falha ao ler o token do aparelho: segue para o Login normalmente.
    } finally {
      if (isLatest()) setIsRestoringSession(false);
    }
  }, [dispatch]);

  // Ao abrir o app: tenta restaurar a sessão salva.
  useEffect(() => {
    mountedRef.current = true;
    void restoreSession();
    return () => {
      mountedRef.current = false;
    };
  }, [restoreSession]);

  // Qualquer 401 numa chamada autenticada = sessão expirada → volta ao Login.
  useEffect(() => {
    http.onUnauthorized(endSession);
    return () => http.onUnauthorized(null);
  }, [endSession]);

  // -------------------------------------------------------------------------
  // Autenticação
  // -------------------------------------------------------------------------

  const signIn = useCallback(
    (identifier: string, password: string): Promise<ActionResult<User>> => {
      if (!identifier.trim() || !password) {
        return Promise.resolve(fail('Preencha e-mail/usuário e senha.'));
      }
      return authenticate(() => api.auth.login(identifier.trim(), password));
    },
    [authenticate],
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

      // E-mail/usuário repetidos são conferidos pelo servidor (409).
      return authenticate(() =>
        api.auth.register({ name, username, email, password: input.password }),
      );
    },
    [authenticate],
  );

  const signInWithProvider = useCallback(
    (provider: SocialProvider): Promise<ActionResult<User>> =>
      authenticate(() => api.auth.social(provider)),
    [authenticate],
  );

  const requestPasswordReset = useCallback(
    (identifier: string): Promise<ActionResult<string>> => {
      if (!identifier.trim()) {
        return Promise.resolve(fail('Digite seu e-mail ou usuário no campo acima.'));
      }
      return withLoading(async () => {
        const result = await callApi(() => api.auth.forgotPassword(identifier.trim()));
        return result.ok ? ok(result.data.email) : fail<string>(result.error);
      });
    },
    [callApi, withLoading],
  );

  const signOut = endSession;

  const refresh = useCallback(async (): Promise<ActionResult> => {
    if (!stateRef.current.currentUserId) return fail('Faça login para continuar.');
    touchedLikesRef.current.clear();
    const result = await callApi(fetchSessionData);
    if (!result.ok) return fail(result.error);
    // Curtidas alteradas DURANTE o refresh valem mais que o snapshot, que pode
    // ter sido lido antes delas (senão o coração "desmarcaria" sozinho).
    const touched = new Set([...touchedLikesRef.current, ...pendingLikesRef.current]);
    const localLiked = new Set(stateRef.current.likedEntryIds);
    const likedEntryIds = [
      ...result.data.likedEntryIds.filter((id) => !touched.has(id)),
      ...[...touched].filter((id) => localLiked.has(id)),
    ];
    dispatch({ type: 'LOAD_SESSION', data: { ...result.data, likedEntryIds } });
    return ok(undefined);
  }, [callApi, dispatch]);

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
    async (changes: ProfileChanges): Promise<ActionResult<User>> => {
      const me = requireCurrentUser();
      if (!me.ok) return me;

      const name = changes.name !== undefined ? changes.name.trim() : undefined;
      if (name !== undefined && !name) return fail('O nome não pode ficar vazio.');
      const bio = changes.bio !== undefined ? changes.bio.trim() : undefined;
      if (bio !== undefined && bio.length > MAX_BIO_LENGTH) {
        return fail(`A bio pode ter no máximo ${MAX_BIO_LENGTH} caracteres.`);
      }

      // `undefined` não vai no JSON: o servidor mantém o valor atual.
      const result = await callApi(() =>
        api.me.update({ name, bio, avatarUrl: changes.avatarUrl }),
      );
      if (result.ok) dispatch({ type: 'SAVE_USER', user: result.data });
      return result;
    },
    [callApi, dispatch, requireCurrentUser],
  );

  const setFavoriteGames = useCallback(
    async (gameIds: string[]): Promise<ActionResult<User>> => {
      const me = requireCurrentUser();
      if (!me.ok) return me;

      const validIds = new Set(stateRef.current.games.map((g) => g.id));
      const unique = [...new Set(gameIds)].filter((id) => validIds.has(id));
      if (unique.length > MAX_FAVORITE_GAMES) {
        return fail(`Escolha no máximo ${MAX_FAVORITE_GAMES} jogos favoritos.`);
      }

      const result = await callApi(() => api.me.setFavorites(unique));
      if (result.ok) dispatch({ type: 'SAVE_USER', user: result.data });
      return result;
    },
    [callApi, dispatch, requireCurrentUser],
  );

  // -------------------------------------------------------------------------
  // Diário
  // -------------------------------------------------------------------------

  const saveDiaryEntry = useCallback(
    async (input: DiaryEntryInput): Promise<ActionResult<DiaryEntry>> => {
      const { currentUserId, games } = stateRef.current;
      if (!currentUserId) return fail('Faça login para registrar jogos.');

      const game = games.find((g) => g.id === input.gameId);
      if (!game) return fail('Jogo não encontrado.');

      const error = validateDiaryChanges(game, input);
      if (error) return fail(error);

      // O servidor faz o "upsert" por (usuário, jogo), aplica as regras do
      // registro (nota, datas automáticas...) e sincroniza a wishlist.
      const result = await callApi(() => api.diary.save(input));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SAVE_DIARY_ENTRY', entry: result.data.entry, wishlist: result.data.wishlist });
      return ok(result.data.entry);
    },
    [callApi, dispatch],
  );

  const updateDiaryEntry = useCallback(
    async (entryId: string, changes: DiaryEntryChanges): Promise<ActionResult<DiaryEntry>> => {
      const { currentUserId, games, diaryEntries } = stateRef.current;
      if (!currentUserId) return fail('Faça login para editar registros.');

      const current = diaryEntries.find((e) => e.id === entryId);
      if (!current) return fail('Registro não encontrado.');
      if (current.userId !== currentUserId) return fail('Você só pode editar os seus registros.');

      const game = games.find((g) => g.id === current.gameId);
      if (!game) return fail('Jogo não encontrado.');

      const error = validateDiaryChanges(game, changes);
      if (error) return fail(error);

      const result = await callApi(() => api.diary.update(entryId, changes));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SAVE_DIARY_ENTRY', entry: result.data.entry, wishlist: result.data.wishlist });
      return ok(result.data.entry);
    },
    [callApi, dispatch],
  );

  const removeDiaryEntry = useCallback(
    async (entryId: string): Promise<ActionResult> => {
      const { currentUserId, diaryEntries } = stateRef.current;
      const entry = diaryEntries.find((e) => e.id === entryId);
      if (!entry) return fail('Registro não encontrado.');
      if (entry.userId !== currentUserId) return fail('Você só pode remover os seus registros.');

      const result = await callApi(() => api.diary.remove(entryId));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'REMOVE_DIARY_ENTRY', entryId });
      return ok(undefined);
    },
    [callApi, dispatch],
  );

  // -------------------------------------------------------------------------
  // Social
  // -------------------------------------------------------------------------

  /**
   * Curtir é OTIMISTA: o coração muda na hora (a rede pode demorar e curtir
   * é uma ação de baixo risco) e volta ao estado anterior se a API falhar.
   */
  const toggleEntryLike = useCallback(
    async (entryId: string): Promise<ActionResult<boolean>> => {
      const { currentUserId, diaryEntries, likedEntryIds } = stateRef.current;
      if (!currentUserId) return fail('Faça login para curtir.');
      if (!diaryEntries.some((e) => e.id === entryId)) return fail('Atividade não encontrada.');

      const wasLiked = likedEntryIds.includes(entryId);
      // Toque repetido antes da resposta: ignora, para os pedidos não se cruzarem.
      if (pendingLikesRef.current.has(entryId)) return ok(wasLiked);

      const epoch = sessionEpochRef.current;
      pendingLikesRef.current.add(entryId);
      touchedLikesRef.current.add(entryId);
      dispatch({ type: 'SET_ENTRY_LIKED', entryId, liked: !wasLiked });

      const result = await callApi(() =>
        wasLiked ? api.diary.unlike(entryId) : api.diary.like(entryId),
      );
      pendingLikesRef.current.delete(entryId);

      if (!result.ok) {
        // Desfaz a mudança otimista (se ainda for a mesma sessão).
        if (epoch === sessionEpochRef.current) {
          dispatch({ type: 'SET_ENTRY_LIKED', entryId, liked: wasLiked });
        }
        return fail(result.error);
      }
      return ok(result.data.liked);
    },
    [callApi, dispatch],
  );

  const toggleFollow = useCallback(
    async (userId: string): Promise<ActionResult<boolean>> => {
      const me = requireCurrentUser();
      if (!me.ok) return fail(me.error);
      if (userId === me.data.id) return fail('Você não pode seguir a si mesmo.');

      const wasFollowing = me.data.followingIds.includes(userId);
      // A API devolve a pessoa seguida; o próprio perfil (followingIds e
      // contadores) é relido de /me para ficar igual ao servidor.
      const result = await callApi(async () => {
        const target = await (wasFollowing ? api.users.unfollow(userId) : api.users.follow(userId));
        const updatedMe = await api.me.get();
        return { target, updatedMe };
      });
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SAVE_USER', user: result.data.target });
      dispatch({ type: 'SAVE_USER', user: result.data.updatedMe });
      return ok(!wasFollowing);
    },
    [callApi, dispatch, requireCurrentUser],
  );

  // -------------------------------------------------------------------------
  // Wishlist
  // -------------------------------------------------------------------------

  const addToWishlist = useCallback(
    async (gameId: string): Promise<ActionResult> => {
      const { currentUserId, games } = stateRef.current;
      if (!currentUserId) return fail('Faça login para usar a lista de desejos.');
      if (!games.some((g) => g.id === gameId)) return fail('Jogo não encontrado.');

      const result = await callApi(() => api.me.addToWishlist(gameId));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SET_WISHLIST', wishlist: result.data });
      return ok(undefined);
    },
    [callApi, dispatch],
  );

  const removeFromWishlist = useCallback(
    async (gameId: string): Promise<ActionResult> => {
      const { currentUserId } = stateRef.current;
      if (!currentUserId) return fail('Faça login para usar a lista de desejos.');

      // Regra 3: o servidor também apaga o registro "Quero Jogar" do jogo.
      const result = await callApi(() => api.me.removeFromWishlist(gameId));
      if (!result.ok) return fail(result.error);
      dispatch({
        type: 'SET_WISHLIST',
        wishlist: result.data.wishlist,
        removedEntryId: result.data.removedEntryId,
      });
      return ok(undefined);
    },
    [callApi, dispatch],
  );

  const toggleWishlist = useCallback(
    async (gameId: string): Promise<ActionResult<boolean>> => {
      const inWishlist = stateRef.current.wishlist.items.some((item) => item.gameId === gameId);
      const result = await (inWishlist ? removeFromWishlist(gameId) : addToWishlist(gameId));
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
    async (input: GameListInput): Promise<ActionResult<GameList>> => {
      const { currentUserId, games } = stateRef.current;
      if (!currentUserId) return fail('Faça login para criar listas.');

      const title = validateListTitle(input.title);
      if (!title.ok) return title;

      // Mantém só jogos existentes e remove repetidos, preservando a ordem.
      const validIds = new Set(games.map((g) => g.id));
      const gameIds = [...new Set(input.gameIds ?? [])].filter((id) => validIds.has(id));

      const result = await callApi(() =>
        api.lists.create({
          title: title.data,
          description: input.description?.trim() ?? '',
          gameIds,
          isPublic: input.isPublic ?? true,
        }),
      );
      if (result.ok) dispatch({ type: 'SAVE_LIST', list: result.data });
      return result;
    },
    [callApi, dispatch],
  );

  const updateList = useCallback(
    async (listId: string, changes: GameListChanges): Promise<ActionResult<GameList>> => {
      const owned = getOwnedList(listId);
      if (!owned.ok) return owned;

      let title: string | undefined;
      if (changes.title !== undefined) {
        const validated = validateListTitle(changes.title);
        if (!validated.ok) return validated;
        title = validated.data;
      }

      const result = await callApi(() =>
        api.lists.update(listId, {
          title,
          description: changes.description?.trim(),
          isPublic: changes.isPublic,
        }),
      );
      if (result.ok) dispatch({ type: 'SAVE_LIST', list: result.data });
      return result;
    },
    [callApi, dispatch, getOwnedList],
  );

  const deleteList = useCallback(
    async (listId: string): Promise<ActionResult> => {
      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);

      const result = await callApi(() => api.lists.remove(listId));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'DELETE_LIST', listId });
      return ok(undefined);
    },
    [callApi, dispatch, getOwnedList],
  );

  const addGameToList = useCallback(
    async (listId: string, gameId: string): Promise<ActionResult> => {
      if (listId === WISHLIST_LIST_ID) return addToWishlist(gameId);

      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);
      if (!stateRef.current.games.some((g) => g.id === gameId)) return fail('Jogo não encontrado.');
      if (owned.data.gameIds.includes(gameId)) return ok(undefined); // já está: nada a fazer

      const result = await callApi(() => api.lists.addGame(listId, gameId));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SAVE_LIST', list: result.data });
      return ok(undefined);
    },
    [addToWishlist, callApi, dispatch, getOwnedList],
  );

  const removeGameFromList = useCallback(
    async (listId: string, gameId: string): Promise<ActionResult> => {
      if (listId === WISHLIST_LIST_ID) return removeFromWishlist(gameId);

      const owned = getOwnedList(listId);
      if (!owned.ok) return fail(owned.error);
      if (!owned.data.gameIds.includes(gameId)) return ok(undefined);

      const result = await callApi(() => api.lists.removeGame(listId, gameId));
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SAVE_LIST', list: result.data });
      return ok(undefined);
    },
    [callApi, dispatch, getOwnedList, removeFromWishlist],
  );

  const toggleSavedList = useCallback(
    async (listId: string): Promise<ActionResult<boolean>> => {
      const { currentUserId, lists, savedListIds } = stateRef.current;
      if (!currentUserId) return fail('Faça login para salvar listas.');
      const list = lists.find((l) => l.id === listId);
      if (!list) return fail('Lista não encontrada.');
      if (list.ownerId === currentUserId) return fail('Essa lista já é sua.');

      const wasSaved = savedListIds.includes(listId);
      if (!wasSaved && !list.isPublic) return fail('Essa lista é privada.');

      const result = await callApi(() =>
        wasSaved ? api.me.unsaveList(listId) : api.me.saveList(listId),
      );
      if (!result.ok) return fail(result.error);
      dispatch({ type: 'SET_SAVED_LISTS', listIds: result.data });
      return ok(!wasSaved);
    },
    [callApi, dispatch],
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

  const myWishlist = currentUserId ? state.wishlist : EMPTY_WISHLIST;
  const myLikedIds = useMemo(() => new Set(state.likedEntryIds), [state.likedEntryIds]);
  const mySavedIds = state.savedListIds;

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

  // `likesCount` do servidor conta só as curtidas de OUTRAS pessoas; a do
  // usuário logado é somada aqui (assim a mudança otimista aparece na hora).
  const getEntryLikes = useCallback(
    (entry: DiaryEntry) => entry.likesCount + (myLikedIds.has(entry.id) ? 1 : 0),
    [myLikedIds],
  );

  const isFollowing = useCallback(
    (userId: string) => currentUser?.followingIds.includes(userId) ?? false,
    [currentUser],
  );

  const isListSaved = useCallback((listId: string) => mySavedIds.includes(listId), [mySavedIds]);

  // -------------------------------------------------------------------------
  // Valor exposto — memorizado para não re-renderizar consumidores à toa
  // -------------------------------------------------------------------------

  const value = useMemo<GameDexContextValue>(
    () => ({
      currentUser,
      isAuthenticated: currentUser !== null,
      isRestoringSession,
      restoreError,
      retryRestore: restoreSession,
      isAuthenticating,
      signIn,
      signUp,
      signInWithProvider,
      requestPasswordReset,
      signOut,
      refresh,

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
      isFollowing,
      toggleFollow,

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
      isRestoringSession,
      restoreError,
      restoreSession,
      isAuthenticating,
      signIn,
      signUp,
      signInWithProvider,
      requestPasswordReset,
      signOut,
      refresh,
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
      isFollowing,
      toggleFollow,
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
 * const result = await saveDiaryEntry({ gameId: '4', status: 'zerado', rating: 4.5, platform: 'PC' });
 * if (!result.ok) Alert.alert('Ops', result.error);
 */
export function useGameDex(): GameDexContextValue {
  const context = useContext(GameDexContext);
  if (!context) {
    throw new Error('useGameDex deve ser usado dentro de <GameDexProvider>.');
  }
  return context;
}
