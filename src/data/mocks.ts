/**
 * Dados mockados do GameDex.
 *
 * Simulam o que viria de uma API. Os jogos são reais (ano, estúdio e
 * plataformas conferem); médias, usuários, resenhas e listas são fictícios.
 * O usuário logado e as atividades reproduzem os exemplos do protótipo do
 * Figma (Alex Silva, Hollow Knight em "Continue jogando", Marina concluindo
 * Celeste "há 2 h"...).
 *
 * As datas do feed são RELATIVAS ao momento em que o app abre (hoursAgo /
 * daysAgo), para "há 2 h" continuar fazendo sentido em qualquer dia.
 *
 * Imagens: CDN pública da Steam (capas 600x900 e banners 460x215). Para uso
 * offline, troque por arquivos em /assets.
 */
import type { DiaryEntry, Game, GameList, User, WishlistItem } from '../types';
import { daysAgo, hoursAgo } from '../utils/date';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STEAM_CDN = 'https://cdn.cloudflare.steamstatic.com/steam/apps';
const steamCover = (appId: number) => `${STEAM_CDN}/${appId}/library_600x900.jpg`;
const steamBanner = (appId: number) => `${STEAM_CDN}/${appId}/header.jpg`;

/** Campos padrão de um registro, para os mocks ficarem enxutos. */
const entryDefaults = {
  rating: null,
  review: '',
  hoursPlayed: null,
  sharedToFeed: true,
  containsSpoilers: false,
  startedAt: null,
  finishedAt: null,
  likesCount: 0,
  commentsCount: 0,
} satisfies Partial<DiaryEntry>;

// ---------------------------------------------------------------------------
// Credenciais de demonstração
// ---------------------------------------------------------------------------

/** Pré-preenchidas na tela de Login. Também é possível entrar com "alexjoga". */
export const MOCK_CREDENTIALS = {
  identifier: 'demo@gamedex.com',
  password: '123456',
} as const;

/** ID do usuário usado no login social (Google/Apple) simulado. */
export const DEMO_USER_ID = 'u1';

/**
 * Senhas dos usuários mockados (userId → senha). Num backend real isso NUNCA
 * ficaria no app — aqui serve só para simular a validação do login.
 */
export const MOCK_PASSWORDS: Record<string, string> = {
  u1: '123456',
  u2: '123456',
  u3: '123456',
  u4: '123456',
  u5: '123456',
  u6: '123456',
};

// ---------------------------------------------------------------------------
// Jogos
// ---------------------------------------------------------------------------

export const MOCK_GAMES: Game[] = [
  {
    id: 'g1',
    title: 'Elden Ring',
    coverUrl: steamCover(1245620),
    bannerUrl: steamBanner(1245620),
    developer: 'FromSoftware',
    publisher: 'Bandai Namco',
    releaseYear: 2022,
    genres: ['RPG', 'Ação', 'Mundo Aberto', 'Soulslike'],
    platforms: ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One'],
    synopsis:
      'Levante-se, Maculado, e seja guiado pela graça para portar o poder do Anel Prístino e se tornar um Lorde Prístino nas Terras Intermédias.',
    averageRating: 4.7,
    ratingsCount: 18432,
    weeklyLogs: 980,
  },
  {
    id: 'g2',
    title: "Baldur's Gate 3",
    coverUrl: steamCover(1086940),
    bannerUrl: steamBanner(1086940),
    developer: 'Larian Studios',
    publisher: 'Larian Studios',
    releaseYear: 2023,
    genres: ['RPG', 'Estratégia', 'Aventura'],
    platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'],
    synopsis:
      'Reúna seu grupo e retorne aos Reinos Esquecidos em uma história de companheirismo, traição, sacrifício e sobrevivência, com a sedução do poder absoluto.',
    averageRating: 4.8,
    ratingsCount: 15210,
    weeklyLogs: 890,
  },
  {
    id: 'g3',
    title: 'Hades',
    coverUrl: steamCover(1145360),
    bannerUrl: steamBanner(1145360),
    developer: 'Supergiant Games',
    publisher: 'Supergiant Games',
    releaseYear: 2020,
    genres: ['Roguelike', 'Ação', 'Indie'],
    platforms: ['PC', 'Nintendo Switch', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One'],
    synopsis:
      'Desafie o deus dos mortos enquanto abre caminho para fora do Submundo neste roguelike dos criadores de Bastion e Transistor.',
    averageRating: 4.6,
    ratingsCount: 12876,
    weeklyLogs: 940,
  },
  {
    id: 'g4',
    title: 'Hollow Knight',
    coverUrl: steamCover(367520),
    bannerUrl: steamBanner(367520),
    developer: 'Team Cherry',
    publisher: 'Team Cherry',
    releaseYear: 2017,
    genres: ['Metroidvania', 'Plataforma', 'Indie', 'Aventura'],
    platforms: ['PC', 'Nintendo Switch', 'PlayStation 4', 'Xbox One'],
    synopsis:
      'Explore cavernas sinuosas, cidades antigas e ermos mortais em Hallownest, um reino de insetos arruinado e cheio de segredos.',
    averageRating: 4.6,
    ratingsCount: 11045,
    weeklyLogs: 620,
  },
  {
    id: 'g5',
    title: 'The Witcher 3: Wild Hunt',
    coverUrl: steamCover(292030),
    bannerUrl: steamBanner(292030),
    developer: 'CD Projekt Red',
    publisher: 'CD Projekt',
    releaseYear: 2015,
    genres: ['RPG', 'Aventura', 'Mundo Aberto'],
    platforms: ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One', 'Nintendo Switch'],
    synopsis:
      'Como Geralt de Rívia, um caçador de monstros profissional, procure a criança da profecia em um vasto mundo aberto.',
    averageRating: 4.7,
    ratingsCount: 20511,
    weeklyLogs: 540,
  },
  {
    id: 'g6',
    title: 'Red Dead Redemption 2',
    coverUrl: steamCover(1174180),
    bannerUrl: steamBanner(1174180),
    developer: 'Rockstar Games',
    publisher: 'Rockstar Games',
    releaseYear: 2018,
    genres: ['Aventura', 'Ação', 'Mundo Aberto'],
    platforms: ['PC', 'PlayStation 4', 'Xbox One'],
    synopsis:
      'América, 1899. Arthur Morgan e a gangue Van der Linde estão em fuga enquanto o fim da era do Velho Oeste se aproxima.',
    averageRating: 4.7,
    ratingsCount: 19870,
    weeklyLogs: 610,
  },
  {
    id: 'g7',
    title: 'Stardew Valley',
    coverUrl: steamCover(413150),
    bannerUrl: steamBanner(413150),
    developer: 'ConcernedApe',
    publisher: 'ConcernedApe',
    releaseYear: 2016,
    genres: ['Simulação', 'RPG', 'Indie'],
    platforms: ['PC', 'Nintendo Switch', 'PlayStation 4', 'Xbox One', 'Mobile'],
    synopsis:
      'Você herdou a velha fazenda do seu avô em Stardew Valley. Com ferramentas usadas e algumas moedas, é hora de começar uma nova vida.',
    averageRating: 4.8,
    ratingsCount: 14302,
    weeklyLogs: 910,
  },
  {
    id: 'g8',
    title: 'Celeste',
    coverUrl: steamCover(504230),
    bannerUrl: steamBanner(504230),
    developer: 'Maddy Makes Games',
    publisher: 'Maddy Makes Games',
    releaseYear: 2018,
    genres: ['Plataforma', 'Indie'],
    platforms: ['PC', 'Nintendo Switch', 'PlayStation 4', 'Xbox One'],
    synopsis:
      'Ajude Madeline a sobreviver aos seus demônios internos na jornada até o topo da Montanha Celeste, neste plataforma desafiador feito à mão.',
    averageRating: 4.6,
    ratingsCount: 8120,
    weeklyLogs: 480,
  },
  {
    id: 'g9',
    title: 'Cyberpunk 2077',
    coverUrl: steamCover(1091500),
    bannerUrl: steamBanner(1091500),
    developer: 'CD Projekt Red',
    publisher: 'CD Projekt',
    releaseYear: 2020,
    genres: ['RPG', 'Ação', 'Ficção Científica'],
    platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S', 'PlayStation 4', 'Xbox One'],
    synopsis:
      'Em Night City, uma megalópole obcecada por poder, glamour e modificações corporais, você é V, um mercenário atrás de um implante único.',
    averageRating: 4.1,
    ratingsCount: 16754,
    weeklyLogs: 700,
  },
  {
    id: 'g10',
    title: 'God of War',
    coverUrl: steamCover(1593500),
    bannerUrl: steamBanner(1593500),
    developer: 'Santa Monica Studio',
    publisher: 'Sony Interactive Entertainment',
    releaseYear: 2018,
    genres: ['Aventura', 'Ação'],
    platforms: ['PlayStation 4', 'PC'],
    synopsis:
      'Kratos vive como homem no reino dos deuses e monstros nórdicos, onde precisa ensinar o filho a sobreviver.',
    averageRating: 4.7,
    ratingsCount: 13980,
    weeklyLogs: 650,
  },
  {
    id: 'g11',
    title: 'Sekiro: Shadows Die Twice',
    coverUrl: steamCover(814380),
    bannerUrl: steamBanner(814380),
    developer: 'FromSoftware',
    publisher: 'Activision',
    releaseYear: 2019,
    genres: ['Ação', 'Aventura', 'Soulslike'],
    platforms: ['PC', 'PlayStation 4', 'Xbox One'],
    synopsis:
      'No Japão do fim do século XVI, um shinobi desonrado precisa resgatar seu jovem senhor e se vingar de seu arqui-inimigo.',
    averageRating: 4.5,
    ratingsCount: 9632,
    weeklyLogs: 430,
  },
  {
    id: 'g12',
    title: 'Disco Elysium',
    coverUrl: steamCover(632470),
    bannerUrl: steamBanner(632470),
    developer: 'ZA/UM',
    publisher: 'ZA/UM',
    releaseYear: 2019,
    genres: ['RPG', 'Investigação', 'Indie'],
    platforms: ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One', 'Nintendo Switch'],
    synopsis:
      'Você é um detetive com um sistema de habilidades único e um quarteirão inteiro para investigar. Interrogue personagens, resolva assassinatos — ou aceite subornos.',
    averageRating: 4.6,
    ratingsCount: 7410,
    weeklyLogs: 390,
  },
  {
    id: 'g13',
    title: 'Balatro',
    coverUrl: steamCover(2379780),
    bannerUrl: steamBanner(2379780),
    developer: 'LocalThunk',
    publisher: 'Playstack',
    releaseYear: 2024,
    genres: ['Roguelike', 'Cartas', 'Indie'],
    platforms: ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One', 'Nintendo Switch', 'Mobile'],
    synopsis:
      'Um roguelike de construção de baralho inspirado no pôquer: monte mãos ilegais, descubra coringas poderosos e acione combos absurdos.',
    averageRating: 4.5,
    ratingsCount: 6230,
    weeklyLogs: 860,
  },
  {
    id: 'g14',
    title: 'Portal 2',
    coverUrl: steamCover(620),
    bannerUrl: steamBanner(620),
    developer: 'Valve',
    publisher: 'Valve',
    releaseYear: 2011,
    genres: ['Puzzle', 'Aventura'],
    platforms: ['PC', 'Nintendo Switch'],
    synopsis:
      'Chell desperta no Aperture Science Enrichment Center, agora em ruínas, e precisa enfrentar GLaDOS outra vez com a ajuda do robô Wheatley.',
    averageRating: 4.8,
    ratingsCount: 17320,
    weeklyLogs: 350,
  },
  {
    id: 'g15',
    title: 'Journey',
    coverUrl: steamCover(638230),
    bannerUrl: steamBanner(638230),
    developer: 'thatgamecompany',
    publisher: 'Annapurna Interactive',
    releaseYear: 2012,
    genres: ['Aventura', 'Indie'],
    platforms: ['PC', 'PlayStation 4', 'Mobile'],
    synopsis:
      'Atravesse um deserto vasto rumo a uma montanha no horizonte, numa jornada sem palavras que pode ser compartilhada com um desconhecido.',
    averageRating: 4.5,
    ratingsCount: 9120,
    weeklyLogs: 300,
  },
];

// ---------------------------------------------------------------------------
// Usuários (sem foto → a UI mostra o ícone de pessoa, como no protótipo)
// ---------------------------------------------------------------------------

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    name: 'Alex Silva',
    username: 'alexjoga',
    email: 'demo@gamedex.com',
    avatarUrl: null,
    bio: 'Colecionando histórias, uma partida por vez.',
    followingIds: ['u2', 'u3', 'u4'],
    followersCount: 128,
    followingCount: 96,
    favoriteGameIds: ['g8', 'g3', 'g14', 'g15'],
  },
  {
    id: 'u2',
    name: 'Marina Costa',
    username: 'marina.gg',
    email: 'marina@gamedex.com',
    avatarUrl: null,
    bio: 'Indies, plataforma e muito café.',
    followingIds: ['u1', 'u3'],
    followersCount: 342,
    followingCount: 180,
    favoriteGameIds: ['g8', 'g4', 'g7', 'g3'],
  },
  {
    id: 'u3',
    name: 'Rafael Lima',
    username: 'rafa_lima',
    email: 'rafael@gamedex.com',
    avatarUrl: null,
    bio: 'Platinador compulsivo. PS5 e PC.',
    followingIds: ['u1'],
    followersCount: 89,
    followingCount: 75,
    favoriteGameIds: ['g10', 'g6', 'g1', 'g11'],
  },
  {
    id: 'u4',
    name: 'Beatriz Souza',
    username: 'bia.souza',
    email: 'beatriz@gamedex.com',
    avatarUrl: null,
    bio: 'Escrevo resenhas longas demais sobre RPGs.',
    followingIds: ['u1', 'u2'],
    followersCount: 512,
    followingCount: 140,
    favoriteGameIds: ['g12', 'g2', 'g5', 'g9'],
  },
  {
    id: 'u5',
    name: 'Pedro Alves',
    username: 'pedroalves',
    email: 'pedro@gamedex.com',
    avatarUrl: null,
    bio: 'Roguelikes até as 3 da manhã.',
    followingIds: [],
    followersCount: 1203,
    followingCount: 64,
    favoriteGameIds: ['g13', 'g3', 'g6', 'g2'],
  },
  {
    id: 'u6',
    name: 'Carla Mendes',
    username: 'carlamendes',
    email: 'carla@gamedex.com',
    avatarUrl: null,
    bio: 'Speedrunner nas horas vagas.',
    followingIds: ['u5'],
    followersCount: 870,
    followingCount: 210,
    favoriteGameIds: ['g3', 'g8', 'g14', 'g4'],
  },
];

// ---------------------------------------------------------------------------
// Registros do diário (um por par usuário + jogo)
// ---------------------------------------------------------------------------

export const MOCK_DIARY_ENTRIES: DiaryEntry[] = [
  // ---- Usuário logado (u1 · Alex Silva) ----
  {
    ...entryDefaults,
    id: 'd1',
    userId: 'u1',
    gameId: 'g4', // Hollow Knight → "Continue jogando"
    status: 'jogando',
    platform: 'PC',
    hoursPlayed: 18,
    startedAt: daysAgo(12),
    createdAt: daysAgo(12),
    updatedAt: daysAgo(6),
  },
  {
    ...entryDefaults,
    id: 'd2',
    userId: 'u1',
    gameId: 'g8', // Celeste → "Último registro"
    status: 'zerado',
    rating: 5,
    review: 'Cada morte foi uma lição. Chegar ao topo da montanha foi catártico.',
    platform: 'PC',
    hoursPlayed: 11,
    startedAt: daysAgo(20),
    finishedAt: daysAgo(5),
    likesCount: 7,
    commentsCount: 1,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(5),
  },
  {
    ...entryDefaults,
    id: 'd3',
    userId: 'u1',
    gameId: 'g3', // Hades
    status: 'zerado',
    rating: 4.5,
    review: 'Gameplay viciante e uma narrativa que avança a cada morte. Trilha sonora absurda.',
    platform: 'Nintendo Switch',
    hoursPlayed: 42,
    finishedAt: daysAgo(40),
    likesCount: 15,
    commentsCount: 2,
    createdAt: daysAgo(70),
    updatedAt: daysAgo(40),
  },
  {
    ...entryDefaults,
    id: 'd4',
    userId: 'u1',
    gameId: 'g1', // Elden Ring
    status: 'zerado',
    rating: 5,
    review: 'A sensação de descobrir cada área sem nenhum marcador no mapa é única.',
    platform: 'PlayStation 5',
    hoursPlayed: 120,
    finishedAt: daysAgo(60),
    likesCount: 31,
    commentsCount: 5,
    createdAt: daysAgo(110),
    updatedAt: daysAgo(60),
  },
  {
    ...entryDefaults,
    id: 'd5',
    userId: 'u1',
    gameId: 'g9', // Cyberpunk 2077
    status: 'abandonado',
    rating: 2.5,
    review: 'Night City é linda, mas não consegui me prender à história principal.',
    platform: 'PC',
    hoursPlayed: 15,
    finishedAt: daysAgo(200),
    createdAt: daysAgo(230),
    updatedAt: daysAgo(200),
  },
  {
    ...entryDefaults,
    id: 'd6',
    userId: 'u1',
    gameId: 'g11', // Sekiro → também está na wishlist ("Quero jogar")
    status: 'quero_jogar',
    platform: 'PlayStation 4',
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  },
  {
    ...entryDefaults,
    id: 'd7',
    userId: 'u1',
    gameId: 'g14', // Portal 2
    status: 'zerado',
    rating: 5,
    review: 'Roteiro afiado, puzzles perfeitos e o melhor vilão da história dos games.',
    platform: 'PC',
    hoursPlayed: 14,
    finishedAt: daysAgo(300),
    createdAt: daysAgo(310),
    updatedAt: daysAgo(300),
  },
  {
    ...entryDefaults,
    id: 'd8',
    userId: 'u1',
    gameId: 'g15', // Journey
    status: 'zerado',
    rating: 4.5,
    platform: 'PlayStation 4',
    hoursPlayed: 3,
    finishedAt: daysAgo(400),
    createdAt: daysAgo(400),
    updatedAt: daysAgo(400),
  },

  // ---- Quem o Alex segue (aba "Seguindo") ----
  {
    ...entryDefaults,
    id: 'f1',
    userId: 'u2',
    gameId: 'g8', // exemplo exato do protótipo
    status: 'zerado',
    rating: 5,
    review: 'Uma escalada difícil de esquecer. A trilha e a história valem cada tentativa.',
    platform: 'Nintendo Switch',
    hoursPlayed: 12,
    finishedAt: hoursAgo(2),
    likesCount: 24,
    commentsCount: 6,
    createdAt: daysAgo(14),
    updatedAt: hoursAgo(2),
  },
  {
    ...entryDefaults,
    id: 'f2',
    userId: 'u3',
    gameId: 'g10',
    status: 'zerado',
    rating: 4.5,
    review: 'A relação entre Kratos e Atreus carrega o jogo inteiro. O plano-sequência é um feito técnico.',
    platform: 'PlayStation 4',
    hoursPlayed: 30,
    finishedAt: hoursAgo(5),
    likesCount: 12,
    commentsCount: 3,
    createdAt: daysAgo(25),
    updatedAt: hoursAgo(5),
  },
  {
    ...entryDefaults,
    id: 'f3',
    userId: 'u4',
    gameId: 'g12',
    status: 'zerado',
    rating: 5,
    review: 'O melhor texto que já li num videogame. O encontro com o Fasmídeo no final me deixou sem palavras.',
    platform: 'PC',
    hoursPlayed: 38,
    containsSpoilers: true,
    finishedAt: hoursAgo(26),
    likesCount: 41,
    commentsCount: 9,
    createdAt: daysAgo(40),
    updatedAt: hoursAgo(26),
  },
  {
    ...entryDefaults,
    id: 'f4',
    userId: 'u2',
    gameId: 'g7',
    status: 'jogando',
    rating: 4,
    review: 'Terceiro ano na fazenda e ainda descobrindo coisas novas.',
    platform: 'PC',
    hoursPlayed: 64,
    startedAt: daysAgo(60),
    likesCount: 8,
    commentsCount: 1,
    createdAt: daysAgo(60),
    updatedAt: daysAgo(2),
  },
  {
    ...entryDefaults,
    id: 'f5',
    userId: 'u4',
    gameId: 'g2',
    status: 'zerado',
    rating: 5,
    review: 'Cada escolha importa de verdade. Já estou pensando na segunda campanha.',
    platform: 'PC',
    hoursPlayed: 140,
    finishedAt: daysAgo(3),
    likesCount: 57,
    commentsCount: 14,
    createdAt: daysAgo(80),
    updatedAt: daysAgo(3),
  },
  {
    ...entryDefaults,
    id: 'f6',
    userId: 'u3',
    gameId: 'g1',
    status: 'abandonado',
    rating: 3,
    review: 'Muito bonito, mas a dificuldade não é pra mim no momento.',
    platform: 'PlayStation 5',
    hoursPlayed: 22,
    likesCount: 5,
    commentsCount: 2,
    createdAt: daysAgo(30),
    updatedAt: daysAgo(6),
  },
  {
    ...entryDefaults,
    id: 'f7',
    userId: 'u3',
    gameId: 'g9',
    status: 'jogando',
    platform: 'PlayStation 5',
    sharedToFeed: false, // não compartilhado → não aparece em nenhum feed
    createdAt: daysAgo(1),
    updatedAt: daysAgo(1),
  },

  // ---- Comunidade (aba "Para você") ----
  {
    ...entryDefaults,
    id: 'c1',
    userId: 'u5',
    gameId: 'g13',
    status: 'jogando',
    rating: 4.5,
    review: 'Só mais uma rodada... às 3 da manhã.',
    platform: 'Nintendo Switch',
    hoursPlayed: 51,
    likesCount: 88,
    commentsCount: 12,
    createdAt: daysAgo(20),
    updatedAt: hoursAgo(8),
  },
  {
    ...entryDefaults,
    id: 'c2',
    userId: 'u6',
    gameId: 'g3',
    status: 'zerado',
    rating: 5,
    review: 'Zerei com todas as armas e ainda quero mais. Supergiant no auge.',
    platform: 'PlayStation 5',
    hoursPlayed: 70,
    finishedAt: hoursAgo(20),
    likesCount: 63,
    commentsCount: 7,
    createdAt: daysAgo(50),
    updatedAt: hoursAgo(20),
  },
  {
    ...entryDefaults,
    id: 'c3',
    userId: 'u5',
    gameId: 'g6',
    status: 'zerado',
    rating: 5,
    review: 'O epílogo sozinho já vale mais que muitos jogos inteiros.',
    platform: 'PC',
    hoursPlayed: 95,
    finishedAt: daysAgo(4),
    likesCount: 102,
    commentsCount: 20,
    createdAt: daysAgo(90),
    updatedAt: daysAgo(4),
  },
];

// ---------------------------------------------------------------------------
// Lista de desejos do usuário logado (exibida como a lista "Quero jogar")
// Inclui Sekiro, que também tem registro "Quero Jogar" (d6).
// ---------------------------------------------------------------------------

export const MOCK_WISHLIST: WishlistItem[] = [
  { gameId: 'g13', addedAt: hoursAgo(5) },
  { gameId: 'g11', addedAt: daysAgo(20) },
  { gameId: 'g12', addedAt: daysAgo(30) },
  { gameId: 'g6', addedAt: daysAgo(50) },
  { gameId: 'g5', addedAt: daysAgo(70) },
  { gameId: 'g10', addedAt: daysAgo(90) },
];

// ---------------------------------------------------------------------------
// Listas personalizadas
// ---------------------------------------------------------------------------

export const MOCK_LISTS: GameList[] = [
  {
    id: 'l1',
    ownerId: 'u1',
    title: 'Favoritos de todos os tempos',
    description: 'Os jogos que moldaram meu gosto.',
    gameIds: ['g8', 'g3', 'g14', 'g15', 'g1', 'g5', 'g4', 'g6'],
    isPublic: true,
    createdAt: daysAgo(180),
    updatedAt: daysAgo(2),
  },
  {
    id: 'l2',
    ownerId: 'u1',
    title: 'Indies para o fim de semana',
    description: 'Curtos, marcantes e cabem num sábado.',
    gameIds: ['g8', 'g3', 'g4', 'g7', 'g13', 'g15'],
    isPublic: true,
    createdAt: daysAgo(90),
    updatedAt: daysAgo(5),
  },
  {
    id: 'l3',
    ownerId: 'u4',
    title: 'RPGs com as melhores escritas',
    description: 'Para quem lê todos os diálogos.',
    gameIds: ['g12', 'g2', 'g5', 'g9'],
    isPublic: true,
    createdAt: daysAgo(40),
    updatedAt: daysAgo(9),
  },
  {
    id: 'l4',
    ownerId: 'u2',
    title: 'Plataformas desafiadores',
    description: 'Prepare os dedos.',
    gameIds: ['g8', 'g4', 'g14'],
    isPublic: true,
    createdAt: daysAgo(60),
    updatedAt: daysAgo(15),
  },
  {
    id: 'l5',
    ownerId: 'u5',
    title: 'Para jogar com os amigos',
    description: 'Cooperativos e sofás lotados.',
    gameIds: ['g2', 'g7', 'g14'],
    isPublic: true,
    createdAt: daysAgo(70),
    updatedAt: daysAgo(25),
  },
];

/** Listas de outras pessoas que o usuário logado salvou (aba "Salvas"). */
export const MOCK_SAVED_LIST_IDS: string[] = ['l3', 'l4'];
