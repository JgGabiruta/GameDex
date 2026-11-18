/**
 * Tipagem das rotas do GameDex.
 *
 * Cada "ParamList" diz quais telas existem num navegador e quais parâmetros
 * cada uma recebe (`undefined` = sem parâmetros). Com isso o TypeScript valida
 * `navigation.navigate('GameDetails', { gameId })` e o `route.params` de cada tela.
 *
 * Hierarquia (espelha o protótipo do Figma):
 *
 *   RootStack (native-stack)
 *   ├── Login                       ← só quando NÃO autenticado (Entrar / Criar Conta)
 *   ├── MainTabs (bottom-tabs)      ← quando autenticado
 *   │   ├── Home      "Início"      (feed Seguindo / Para você)
 *   │   ├── Explore   "Explorar"    (busca + em alta)
 *   │   ├── NewLog    "+"           (botão central → abre o modal LogGame)
 *   │   ├── Lists     "Listas"      (Minhas listas / Salvas)
 *   │   └── Profile   "Perfil"      (Diário / Jogos / Resenhas)
 *   ├── GameDetails                 ← empilhada por cima das abas
 *   ├── ListDetails                 ← empilhada por cima das abas
 *   ├── LogGame      (modal)        ← "Registrar jogo"
 *   ├── SelectGame   (modal)        ← escolher jogo ("Trocar" / adicionar à lista)
 *   └── ListForm     (modal)        ← criar / editar lista
 */
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

// ---------------------------------------------------------------------------
// Param lists
// ---------------------------------------------------------------------------

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  /** Rota "fantasma": o botão "+" intercepta o toque e abre o modal LogGame. */
  NewLog: undefined;
  Lists: undefined;
  Profile: undefined;
};

/** Para onde o SelectGame devolve o jogo escolhido. */
export type SelectGameTarget =
  /** Volta para o modal "Registrar jogo" com o jogo escolhido. */
  | { type: 'log' }
  /** Adiciona o jogo à lista e volta. */
  | { type: 'list'; listId: string };

export type RootStackParamList = {
  Login: undefined;
  /** Permite abrir uma aba específica: navigate('MainTabs', { screen: 'Profile' }) */
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  GameDetails: { gameId: string };
  /** Aceita `WISHLIST_LIST_ID` para abrir a lista "Quero jogar". */
  ListDetails: { listId: string };
  /**
   * Modal "Registrar jogo". Sem `gameId` (aberto pelo "+"), a tela pede para
   * escolher um jogo. Se o usuário já tiver registro desse jogo, o formulário
   * abre preenchido (buscado no Contexto via `getMyEntryForGame`).
   */
  LogGame: { gameId?: string } | undefined;
  SelectGame: { target: SelectGameTarget };
  /**
   * Sem `listId` = criar lista; com `listId` = editar lista existente.
   * `addGameId`: cria a lista já com esse jogo e volta para a tela anterior.
   */
  ListForm: { listId?: string; addGameId?: string } | undefined;
};

// ---------------------------------------------------------------------------
// Props das telas — use nos componentes:
//   export default function GameDetailsScreen({ route, navigation }: RootStackScreenProps<'GameDetails'>)
// ---------------------------------------------------------------------------

export type RootStackScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<
  RootStackParamList,
  T
>;

/**
 * Telas das abas navegam tanto entre abas quanto para telas do Stack raiz
 * (ex.: do Início abrir GameDetails) — por isso o CompositeScreenProps.
 */
export type MainTabScreenProps<T extends keyof MainTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, T>,
  RootStackScreenProps<keyof RootStackParamList>
>;

// ---------------------------------------------------------------------------
// Tipagem global: faz `useNavigation()` conhecer as rotas sem genéricos.
// ---------------------------------------------------------------------------

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace ReactNavigation {
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface RootParamList extends RootStackParamList {}
  }
}
