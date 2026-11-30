/**
 * gamedexApi.ts — Uma função tipada para cada endpoint da API REST do GameDex.
 *
 * O contrato (rotas, corpos e respostas) é o do back-end em server/ — base
 * `/api`, JSON, ids como texto e datas ISO 8601. As respostas já chegam no
 * formato dos tipos de src/types, então o Contexto só despacha o que recebe.
 *
 * Fábrica `createGameDexApi(http)`: recebe o cliente HTTP em vez de criá-lo,
 * para que este arquivo NÃO dependa de React Native/Expo (só de axios e dos
 * tipos). Assim dá para usar a mesma API num script Node de teste:
 *
 *   const http = createHttpClient({ baseURL: 'http://localhost:3333/api', getToken: () => token });
 *   const api = createGameDexApi(http);
 *   const { token } = await api.auth.login('alexjoga', '123456');
 *
 * A instância usada pelo app (com SecureStore e a URL do servidor) fica em
 * services/index.ts.
 */
import type {
  AuthResponse,
  DiaryEntry,
  DiaryEntryChanges,
  DiaryEntryInput,
  DiarySaveResponse,
  EntryComment,
  Game,
  GameList,
  GameListChanges,
  GameListInput,
  LikeResponse,
  ProfileChanges,
  SignUpInput,
  SocialProvider,
  User,
  Wishlist,
  WishlistRemoveResponse,
} from '../types';
import type { HttpClient } from './http';

/** Monta um segmento de URL seguro a partir de um id ("12" → "12"). */
const seg = (value: string) => encodeURIComponent(value);

/** Remove parâmetros vazios da query string (`?q=` sem texto não é enviado). */
function query(params: Record<string, string | undefined>) {
  const entries = Object.entries(params).filter(
    (entry): entry is [string, string] => entry[1] !== undefined && entry[1].trim() !== '',
  );
  return entries.length > 0 ? { params: Object.fromEntries(entries) } : undefined;
}

export function createGameDexApi(http: HttpClient) {
  return {
    /** GET /health — o servidor está no ar? */
    health: () => http.get<{ status: 'ok' }>('/health'),

    // -----------------------------------------------------------------------
    // Autenticação (rotas públicas)
    // -----------------------------------------------------------------------
    auth: {
      register: (input: SignUpInput) => http.post<AuthResponse>('/auth/register', input),
      /** `identifier` = e-mail OU nome de usuário (com ou sem "@"). */
      login: (identifier: string, password: string) =>
        http.post<AuthResponse>('/auth/login', { identifier, password }),
      /** Login social SIMULADO pelo servidor (entra na conta de demonstração). */
      social: (provider: SocialProvider) => http.post<AuthResponse>('/auth/social', { provider }),
      /** "Esqueci minha senha" simulado: devolve o e-mail mascarado. */
      forgotPassword: (identifier: string) =>
        http.post<{ email: string }>('/auth/forgot-password', { identifier }),
    },

    // -----------------------------------------------------------------------
    // Usuário logado (/me)
    // -----------------------------------------------------------------------
    me: {
      get: () => http.get<User>('/me'),
      update: (changes: ProfileChanges) => http.patch<User>('/me', changes),
      setFavorites: (gameIds: string[]) => http.put<User>('/me/favorites', { gameIds }),

      getWishlist: () => http.get<Wishlist>('/me/wishlist'),
      addToWishlist: (gameId: string) => http.put<Wishlist>(`/me/wishlist/${seg(gameId)}`),
      removeFromWishlist: (gameId: string) =>
        http.delete<WishlistRemoveResponse>(`/me/wishlist/${seg(gameId)}`),

      /** Ids das listas de outras pessoas salvas, na ordem em que foram salvas. */
      getSavedLists: () => http.get<string[]>('/me/saved-lists'),
      saveList: (listId: string) => http.put<string[]>(`/me/saved-lists/${seg(listId)}`),
      unsaveList: (listId: string) => http.delete<string[]>(`/me/saved-lists/${seg(listId)}`),

      /** Ids dos registros (atividades) que o usuário curtiu. */
      getLikedEntries: () => http.get<string[]>('/me/liked-entries'),
    },

    // -----------------------------------------------------------------------
    // Pessoas
    // -----------------------------------------------------------------------
    users: {
      /** Sem `q`: todos os usuários (o app precisa deles para mostrar autores). */
      list: (q?: string) => http.get<User[]>('/users', query({ q })),
      get: (userId: string) => http.get<User>(`/users/${seg(userId)}`),
      /** Devolve a pessoa seguida, com os contadores atualizados. */
      follow: (userId: string) => http.put<User>(`/users/${seg(userId)}/follow`),
      unfollow: (userId: string) => http.delete<User>(`/users/${seg(userId)}/follow`),
    },

    // -----------------------------------------------------------------------
    // Catálogo
    // -----------------------------------------------------------------------
    games: {
      list: (filters: { q?: string; genre?: string } = {}) =>
        http.get<Game[]>('/games', query(filters)),
      get: (gameId: string) => http.get<Game>(`/games/${seg(gameId)}`),
    },

    // -----------------------------------------------------------------------
    // Diário
    // -----------------------------------------------------------------------
    diary: {
      /** Registros visíveis ao usuário (compartilhados + os próprios), mais recentes primeiro. */
      list: (filters: { gameId?: string; userId?: string } = {}) =>
        http.get<DiaryEntry[]>('/diary-entries', query(filters)),
      /**
       * "Upsert" por (usuário, jogo): cria o registro ou mescla no existente.
       * Campos `undefined` não vão no JSON (= manter); `null` limpa.
       */
      save: (input: DiaryEntryInput) => http.post<DiarySaveResponse>('/diary-entries', input),
      update: (entryId: string, changes: DiaryEntryChanges) =>
        http.patch<DiarySaveResponse>(`/diary-entries/${seg(entryId)}`, changes),
      remove: (entryId: string) => http.delete<void>(`/diary-entries/${seg(entryId)}`),

      like: (entryId: string) => http.put<LikeResponse>(`/diary-entries/${seg(entryId)}/like`),
      unlike: (entryId: string) =>
        http.delete<LikeResponse>(`/diary-entries/${seg(entryId)}/like`),

      listComments: (entryId: string) =>
        http.get<EntryComment[]>(`/diary-entries/${seg(entryId)}/comments`),
      addComment: (entryId: string, text: string) =>
        http.post<EntryComment>(`/diary-entries/${seg(entryId)}/comments`, { text }),
    },

    // -----------------------------------------------------------------------
    // Listas personalizadas (a wishlist "Quero jogar" fica em /me/wishlist)
    // -----------------------------------------------------------------------
    lists: {
      /** Listas visíveis: públicas + as próprias, mais recentes primeiro. */
      list: (q?: string) => http.get<GameList[]>('/lists', query({ q })),
      get: (listId: string) => http.get<GameList>(`/lists/${seg(listId)}`),
      create: (input: GameListInput) => http.post<GameList>('/lists', input),
      update: (listId: string, changes: GameListChanges) =>
        http.patch<GameList>(`/lists/${seg(listId)}`, changes),
      remove: (listId: string) => http.delete<void>(`/lists/${seg(listId)}`),
      addGame: (listId: string, gameId: string) =>
        http.put<GameList>(`/lists/${seg(listId)}/games/${seg(gameId)}`),
      removeGame: (listId: string, gameId: string) =>
        http.delete<GameList>(`/lists/${seg(listId)}/games/${seg(gameId)}`),
    },
  };
}

/** Tipo da API pronta (inferido da fábrica para não repetir as assinaturas). */
export type GameDexApi = ReturnType<typeof createGameDexApi>;
