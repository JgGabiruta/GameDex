/**
 * Dados de exemplo do GameDex — portados de src/data/mocks.ts do app.
 *
 * Os ids dos mocks ("g1", "u1", "d1", "l1"...) são só CHAVES deste arquivo:
 * no banco os ids são SERIAL e o seed os relaciona pelas chaves naturais
 * (api_externa_id = appId da Steam, username...).
 *
 * As datas são RELATIVAS ao momento do seed (hoursAgo / daysAgo), para
 * "há 2 h" continuar fazendo sentido em qualquer dia.
 */
import type { GamePlatform, GameStatus } from '../src/domain/constants';

const STEAM_CDN = 'https://cdn.cloudflare.steamstatic.com/steam/apps';
export const steamCover = (appId: number) => `${STEAM_CDN}/${appId}/library_600x900.jpg`;
export const steamBanner = (appId: number) => `${STEAM_CDN}/${appId}/header.jpg`;

/** Senha de TODAS as contas de exemplo. */
export const SEED_PASSWORD = '123456';
/** Conta de demonstração (login social simulado também entra nela). */
export const DEMO_USER_KEY = 'u1';

export interface SeedGame {
  key: string;
  steamAppId: number;
  title: string;
  developer: string;
  publisher: string;
  releaseYear: number;
  /** O primeiro é o gênero principal. */
  genres: string[];
  platforms: GamePlatform[];
  synopsis: string;
  /** Linha de base da comunidade (catálogo externo). */
  averageRating: number;
  ratingsCount: number;
  weeklyLogs: number;
}

export interface SeedUser {
  key: string;
  name: string;
  username: string;
  email: string;
  bio: string;
  followingKeys: string[];
  favoriteGameKeys: string[];
}

export interface SeedEntry {
  key: string;
  userKey: string;
  gameKey: string;
  status: GameStatus;
  rating: number | null;
  review: string;
  platform: GamePlatform;
  hoursPlayed: number | null;
  sharedToFeed: boolean;
  containsSpoilers: boolean;
  startedAt: Date | null;
  finishedAt: Date | null;
  /** Viram curtidas REAIS de outros usuários (no máximo, nº de outros usuários). */
  likesCount: number;
  /** Viram comentários REAIS de outros usuários. */
  commentsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeedList {
  key: string;
  ownerKey: string;
  title: string;
  description: string;
  gameKeys: string[];
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SeedData {
  platforms: { name: GamePlatform; manufacturer: string | null }[];
  tags: string[];
  games: SeedGame[];
  users: SeedUser[];
  entries: SeedEntry[];
  /** Tags de alguns registros (tabela registro_tag do DER). */
  entryTags: { entryKey: string; tag: string }[];
  wishlist: { userKey: string; gameKey: string; addedAt: Date }[];
  lists: SeedList[];
  savedLists: { userKey: string; listKey: string; savedAt: Date }[];
  commentTexts: string[];
}

export function buildSeedData(now: Date = new Date()): SeedData {
  const HOUR = 60 * 60 * 1000;
  const hoursAgo = (hours: number) => new Date(now.getTime() - hours * HOUR);
  const daysAgo = (days: number) => hoursAgo(days * 24);

  /** Campos padrão de um registro, para os dados ficarem enxutos. */
  const entry = (
    fields: Pick<SeedEntry, 'key' | 'userKey' | 'gameKey' | 'status' | 'platform' | 'createdAt' | 'updatedAt'> &
      Partial<SeedEntry>,
  ): SeedEntry => ({
    rating: null,
    review: '',
    hoursPlayed: null,
    sharedToFeed: true,
    containsSpoilers: false,
    startedAt: null,
    finishedAt: null,
    likesCount: 0,
    commentsCount: 0,
    ...fields,
  });

  return {
    platforms: [
      { name: 'PC', manufacturer: null },
      { name: 'PlayStation 5', manufacturer: 'Sony' },
      { name: 'PlayStation 4', manufacturer: 'Sony' },
      { name: 'Xbox Series X|S', manufacturer: 'Microsoft' },
      { name: 'Xbox One', manufacturer: 'Microsoft' },
      { name: 'Nintendo Switch', manufacturer: 'Nintendo' },
      { name: 'Mobile', manufacturer: null },
    ],

    tags: ['Platinado', 'Rejogando', 'Co-op', 'Speedrun', 'Obra-prima'],

    // -----------------------------------------------------------------------
    // Jogos (reais: ano, estúdio e plataformas conferem; médias fictícias)
    // -----------------------------------------------------------------------
    games: [
      {
        key: 'g1',
        steamAppId: 1245620,
        title: 'Elden Ring',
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
        key: 'g2',
        steamAppId: 1086940,
        title: "Baldur's Gate 3",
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
        key: 'g3',
        steamAppId: 1145360,
        title: 'Hades',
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
        key: 'g4',
        steamAppId: 367520,
        title: 'Hollow Knight',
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
        key: 'g5',
        steamAppId: 292030,
        title: 'The Witcher 3: Wild Hunt',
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
        key: 'g6',
        steamAppId: 1174180,
        title: 'Red Dead Redemption 2',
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
        key: 'g7',
        steamAppId: 413150,
        title: 'Stardew Valley',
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
        key: 'g8',
        steamAppId: 504230,
        title: 'Celeste',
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
        key: 'g9',
        steamAppId: 1091500,
        title: 'Cyberpunk 2077',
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
        key: 'g10',
        steamAppId: 1593500,
        title: 'God of War',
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
        key: 'g11',
        steamAppId: 814380,
        title: 'Sekiro: Shadows Die Twice',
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
        key: 'g12',
        steamAppId: 632470,
        title: 'Disco Elysium',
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
        key: 'g13',
        steamAppId: 2379780,
        title: 'Balatro',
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
        key: 'g14',
        steamAppId: 620,
        title: 'Portal 2',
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
        key: 'g15',
        steamAppId: 638230,
        title: 'Journey',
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
    ],

    // -----------------------------------------------------------------------
    // Usuários (todos com a senha "123456")
    // -----------------------------------------------------------------------
    users: [
      {
        key: 'u1',
        name: 'Alex Silva',
        username: 'alexjoga',
        email: 'demo@gamedex.com',
        bio: 'Colecionando histórias, uma partida por vez.',
        followingKeys: ['u2', 'u3', 'u4'],
        favoriteGameKeys: ['g8', 'g3', 'g14', 'g15'],
      },
      {
        key: 'u2',
        name: 'Marina Costa',
        username: 'marina.gg',
        email: 'marina@gamedex.com',
        bio: 'Indies, plataforma e muito café.',
        followingKeys: ['u1', 'u3'],
        favoriteGameKeys: ['g8', 'g4', 'g7', 'g3'],
      },
      {
        key: 'u3',
        name: 'Rafael Lima',
        username: 'rafa_lima',
        email: 'rafael@gamedex.com',
        bio: 'Platinador compulsivo. PS5 e PC.',
        followingKeys: ['u1'],
        favoriteGameKeys: ['g10', 'g6', 'g1', 'g11'],
      },
      {
        key: 'u4',
        name: 'Beatriz Souza',
        username: 'bia.souza',
        email: 'beatriz@gamedex.com',
        bio: 'Escrevo resenhas longas demais sobre RPGs.',
        followingKeys: ['u1', 'u2'],
        favoriteGameKeys: ['g12', 'g2', 'g5', 'g9'],
      },
      {
        key: 'u5',
        name: 'Pedro Alves',
        username: 'pedroalves',
        email: 'pedro@gamedex.com',
        bio: 'Roguelikes até as 3 da manhã.',
        followingKeys: [],
        favoriteGameKeys: ['g13', 'g3', 'g6', 'g2'],
      },
      {
        key: 'u6',
        name: 'Carla Mendes',
        username: 'carlamendes',
        email: 'carla@gamedex.com',
        bio: 'Speedrunner nas horas vagas.',
        followingKeys: ['u5'],
        favoriteGameKeys: ['g3', 'g8', 'g14', 'g4'],
      },
    ],

    // -----------------------------------------------------------------------
    // Diário (um registro por par usuário + jogo)
    // -----------------------------------------------------------------------
    entries: [
      // ---- Conta de demonstração (u1 · Alex Silva) ----
      entry({
        key: 'd1',
        userKey: 'u1',
        gameKey: 'g4', // Hollow Knight → "Continue jogando"
        status: 'jogando',
        platform: 'PC',
        hoursPlayed: 18,
        startedAt: daysAgo(12),
        createdAt: daysAgo(12),
        updatedAt: daysAgo(6),
      }),
      entry({
        key: 'd2',
        userKey: 'u1',
        gameKey: 'g8', // Celeste → "Último registro"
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
      }),
      entry({
        key: 'd3',
        userKey: 'u1',
        gameKey: 'g3', // Hades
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
      }),
      entry({
        key: 'd4',
        userKey: 'u1',
        gameKey: 'g1', // Elden Ring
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
      }),
      entry({
        key: 'd5',
        userKey: 'u1',
        gameKey: 'g9', // Cyberpunk 2077
        status: 'abandonado',
        rating: 2.5,
        review: 'Night City é linda, mas não consegui me prender à história principal.',
        platform: 'PC',
        hoursPlayed: 15,
        finishedAt: daysAgo(200),
        createdAt: daysAgo(230),
        updatedAt: daysAgo(200),
      }),
      entry({
        key: 'd6',
        userKey: 'u1',
        gameKey: 'g11', // Sekiro → também está na wishlist ("Quero jogar")
        status: 'quero_jogar',
        platform: 'PlayStation 4',
        createdAt: daysAgo(20),
        updatedAt: daysAgo(20),
      }),
      entry({
        key: 'd7',
        userKey: 'u1',
        gameKey: 'g14', // Portal 2
        status: 'zerado',
        rating: 5,
        review: 'Roteiro afiado, puzzles perfeitos e o melhor vilão da história dos games.',
        platform: 'PC',
        hoursPlayed: 14,
        finishedAt: daysAgo(300),
        createdAt: daysAgo(310),
        updatedAt: daysAgo(300),
      }),
      entry({
        key: 'd8',
        userKey: 'u1',
        gameKey: 'g15', // Journey
        status: 'zerado',
        rating: 4.5,
        platform: 'PlayStation 4',
        hoursPlayed: 3,
        finishedAt: daysAgo(400),
        createdAt: daysAgo(400),
        updatedAt: daysAgo(400),
      }),

      // ---- Quem o Alex segue (aba "Seguindo") ----
      entry({
        key: 'f1',
        userKey: 'u2',
        gameKey: 'g8', // exemplo exato do protótipo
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
      }),
      entry({
        key: 'f2',
        userKey: 'u3',
        gameKey: 'g10',
        status: 'zerado',
        rating: 4.5,
        review:
          'A relação entre Kratos e Atreus carrega o jogo inteiro. O plano-sequência é um feito técnico.',
        platform: 'PlayStation 4',
        hoursPlayed: 30,
        finishedAt: hoursAgo(5),
        likesCount: 12,
        commentsCount: 3,
        createdAt: daysAgo(25),
        updatedAt: hoursAgo(5),
      }),
      entry({
        key: 'f3',
        userKey: 'u4',
        gameKey: 'g12',
        status: 'zerado',
        rating: 5,
        review:
          'O melhor texto que já li num videogame. O encontro com o Fasmídeo no final me deixou sem palavras.',
        platform: 'PC',
        hoursPlayed: 38,
        containsSpoilers: true,
        finishedAt: hoursAgo(26),
        likesCount: 41,
        commentsCount: 9,
        createdAt: daysAgo(40),
        updatedAt: hoursAgo(26),
      }),
      entry({
        key: 'f4',
        userKey: 'u2',
        gameKey: 'g7',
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
      }),
      entry({
        key: 'f5',
        userKey: 'u4',
        gameKey: 'g2',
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
      }),
      entry({
        key: 'f6',
        userKey: 'u3',
        gameKey: 'g1',
        status: 'abandonado',
        rating: 3,
        review: 'Muito bonito, mas a dificuldade não é pra mim no momento.',
        platform: 'PlayStation 5',
        hoursPlayed: 22,
        likesCount: 5,
        commentsCount: 2,
        createdAt: daysAgo(30),
        updatedAt: daysAgo(6),
      }),
      entry({
        key: 'f7',
        userKey: 'u3',
        gameKey: 'g9',
        status: 'jogando',
        platform: 'PlayStation 5',
        sharedToFeed: false, // não compartilhado → não aparece em nenhum feed
        createdAt: daysAgo(1),
        updatedAt: daysAgo(1),
      }),

      // ---- Comunidade (aba "Para você") ----
      entry({
        key: 'c1',
        userKey: 'u5',
        gameKey: 'g13',
        status: 'jogando',
        rating: 4.5,
        review: 'Só mais uma rodada... às 3 da manhã.',
        platform: 'Nintendo Switch',
        hoursPlayed: 51,
        likesCount: 88,
        commentsCount: 12,
        createdAt: daysAgo(20),
        updatedAt: hoursAgo(8),
      }),
      entry({
        key: 'c2',
        userKey: 'u6',
        gameKey: 'g3',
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
      }),
      entry({
        key: 'c3',
        userKey: 'u5',
        gameKey: 'g6',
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
      }),
    ],

    entryTags: [
      { entryKey: 'd4', tag: 'Platinado' },
      { entryKey: 'd3', tag: 'Rejogando' },
      { entryKey: 'f3', tag: 'Obra-prima' },
      { entryKey: 'c2', tag: 'Speedrun' },
      { entryKey: 'f4', tag: 'Co-op' },
    ],

    // Lista de desejos da conta demo (inclui Sekiro, que tem registro "Quero Jogar").
    wishlist: [
      { userKey: 'u1', gameKey: 'g13', addedAt: hoursAgo(5) },
      { userKey: 'u1', gameKey: 'g11', addedAt: daysAgo(20) },
      { userKey: 'u1', gameKey: 'g12', addedAt: daysAgo(30) },
      { userKey: 'u1', gameKey: 'g6', addedAt: daysAgo(50) },
      { userKey: 'u1', gameKey: 'g5', addedAt: daysAgo(70) },
      { userKey: 'u1', gameKey: 'g10', addedAt: daysAgo(90) },
    ],

    // -----------------------------------------------------------------------
    // Listas personalizadas
    // -----------------------------------------------------------------------
    lists: [
      {
        key: 'l1',
        ownerKey: 'u1',
        title: 'Favoritos de todos os tempos',
        description: 'Os jogos que moldaram meu gosto.',
        gameKeys: ['g8', 'g3', 'g14', 'g15', 'g1', 'g5', 'g4', 'g6'],
        isPublic: true,
        createdAt: daysAgo(180),
        updatedAt: daysAgo(2),
      },
      {
        key: 'l2',
        ownerKey: 'u1',
        title: 'Indies para o fim de semana',
        description: 'Curtos, marcantes e cabem num sábado.',
        gameKeys: ['g8', 'g3', 'g4', 'g7', 'g13', 'g15'],
        isPublic: true,
        createdAt: daysAgo(90),
        updatedAt: daysAgo(5),
      },
      {
        key: 'l3',
        ownerKey: 'u4',
        title: 'RPGs com as melhores escritas',
        description: 'Para quem lê todos os diálogos.',
        gameKeys: ['g12', 'g2', 'g5', 'g9'],
        isPublic: true,
        createdAt: daysAgo(40),
        updatedAt: daysAgo(9),
      },
      {
        key: 'l4',
        ownerKey: 'u2',
        title: 'Plataformas desafiadores',
        description: 'Prepare os dedos.',
        gameKeys: ['g8', 'g4', 'g14'],
        isPublic: true,
        createdAt: daysAgo(60),
        updatedAt: daysAgo(15),
      },
      {
        key: 'l5',
        ownerKey: 'u5',
        title: 'Para jogar com os amigos',
        description: 'Cooperativos e sofás lotados.',
        gameKeys: ['g2', 'g7', 'g14'],
        isPublic: true,
        createdAt: daysAgo(70),
        updatedAt: daysAgo(25),
      },
    ],

    // Listas de outras pessoas salvas pela conta demo (aba "Salvas"), na ordem.
    savedLists: [
      { userKey: 'u1', listKey: 'l3', savedAt: daysAgo(8) },
      { userKey: 'u1', listKey: 'l4', savedAt: daysAgo(7) },
    ],

    commentTexts: [
      'Concordo demais!',
      'Preciso jogar isso logo.',
      'Que resenha boa, me convenceu.',
      'Essa trilha sonora é demais mesmo.',
      'Fiquei com vontade de rejogar.',
      'Quantas horas você levou para zerar?',
      'Um dos meus favoritos também!',
      'Discordo um pouco, mas entendo o ponto.',
      'Esse final me pegou desprevenido.',
      'Já está na minha lista de desejos.',
    ],
  };
}
