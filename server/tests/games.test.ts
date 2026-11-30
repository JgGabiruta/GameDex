import { beforeAll, describe, expect, it } from 'vitest';

import {
  api,
  bearer,
  DEMO,
  expectError,
  gameIdOf,
  loginAs,
  prisma,
  registerUser,
  useSeededDatabase,
} from './helpers';
import { blendGameStats } from '../src/modules/games/games.mapper';

useSeededDatabase();

let demoToken: string;
beforeAll(async () => {
  demoToken = await loginAs(DEMO.email);
});

type Game = {
  id: string;
  title: string;
  genres: string[];
  platforms: string[];
  averageRating: number;
  ratingsCount: number;
  weeklyLogs: number;
};

describe('GET /api/games', () => {
  it('devolve o catálogo no formato Game do app', async () => {
    const res = await api().get('/api/games').set(bearer(demoToken));
    expect(res.status).toBe(200);
    const games = res.body as Game[];
    expect(games).toHaveLength(15);
    const elden = games.find((g) => g.title === 'Elden Ring')!;
    expect(elden).toMatchObject({
      developer: 'FromSoftware',
      publisher: 'Bandai Namco',
      releaseYear: 2022,
      genres: ['RPG', 'Ação', 'Mundo Aberto', 'Soulslike'], // ordem preservada
      platforms: ['PC', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One'],
      coverUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/library_600x900.jpg',
      bannerUrl: 'https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/header.jpg',
    });
    expect(Object.keys(elden).sort()).toEqual(
      [
        'id', 'title', 'coverUrl', 'bannerUrl', 'developer', 'publisher', 'releaseYear', 'genres',
        'platforms', 'synopsis', 'averageRating', 'ratingsCount', 'weeklyLogs',
      ].sort(),
    );
    // Linha de base 4,7 (18.432 notas) + notas do GameDex (5 da demo e 3 do Rafael).
    expect(elden.ratingsCount).toBe(18434);
    expect(elden.averageRating).toBe(4.7);
    // 980 da base + 1 registro alterado nos últimos 7 dias (Rafael, há 6 dias).
    expect(elden.weeklyLogs).toBe(981);
  });

  it('mantém a ordem das plataformas do catálogo (a primeira é a sugerida ao registrar)', async () => {
    const games = (await api().get('/api/games').set(bearer(demoToken))).body as Game[];
    const platformsOf = (title: string) => games.find((g) => g.title === title)!.platforms;
    expect(platformsOf('God of War')).toEqual(['PlayStation 4', 'PC']);
    expect(platformsOf('Hades')).toEqual([
      'PC', 'Nintendo Switch', 'PlayStation 5', 'PlayStation 4', 'Xbox Series X|S', 'Xbox One',
    ]);
  });

  it('busca sem acentos por título, estúdio, publicadora e gênero', async () => {
    const titles = async (q: string) =>
      ((await api().get(`/api/games?q=${encodeURIComponent(q)}`).set(bearer(demoToken))).body as Game[])
        .map((g) => g.title)
        .sort();
    expect(await titles('cd projekt')).toEqual(['Cyberpunk 2077', 'The Witcher 3: Wild Hunt']);
    expect(await titles('SIMULACAO')).toEqual(['Stardew Valley']);
    expect(await titles('pokémon')).toEqual([]);
    const rpg = await api().get('/api/games?genre=rpg').set(bearer(demoToken));
    expect((rpg.body as Game[]).every((g) => g.genres.includes('RPG'))).toBe(true);
    expect(rpg.body).toHaveLength(6);
  });

  it('GET /api/games/:id e 404 para id inexistente/malformado', async () => {
    const hades = await gameIdOf('Hades');
    const res = await api().get(`/api/games/${hades}`).set(bearer(demoToken));
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Hades');
    expectError(await api().get('/api/games/99999').set(bearer(demoToken)), 404, 'NOT_FOUND', 'Jogo não encontrado.');
    expectError(await api().get('/api/games/g1').set(bearer(demoToken)), 404, 'NOT_FOUND', 'Jogo não encontrado.');
  });
});

describe('estatísticas: linha de base do catálogo + atividade do GameDex', () => {
  it('fórmula de mistura (unidade)', () => {
    const base = { notaMediaGeral: null, totalAvaliacoes: 0, registrosSemana: 0 };
    expect(blendGameStats(base as never, { ratingSum: 0, ratingCount: 0, weeklyCount: 0 })).toEqual({
      averageRating: 0,
      ratingsCount: 0,
      weeklyLogs: 0,
    });
    expect(
      blendGameStats(
        { notaMediaGeral: 4 as never, totalAvaliacoes: 2, registrosSemana: 10 },
        { ratingSum: 9.5, ratingCount: 2, weeklyCount: 3 },
      ),
    ).toEqual({ averageRating: 4.4, ratingsCount: 4, weeklyLogs: 13 });
  });

  it('uma nova nota muda a média, o total e os registros da semana', async () => {
    const portal = await gameIdOf('Portal 2');
    // Linha de base pequena para a mudança ficar visível: 4,0 com 1 nota.
    await prisma.jogo.update({
      where: { id: Number(portal) },
      data: { notaMediaGeral: 4, totalAvaliacoes: 1, registrosSemana: 0 },
    });
    const before = (await api().get(`/api/games/${portal}`).set(bearer(demoToken))).body as Game;
    // Base (4,0 × 1) + nota 5 da demo → 4,5 com 2 notas; nenhum registro recente.
    expect(before).toMatchObject({ averageRating: 4.5, ratingsCount: 2, weeklyLogs: 0 });

    const { token } = await registerUser('stats');
    await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: portal,
      status: 'zerado',
      platform: 'PC',
      rating: 3,
    });
    const after = (await api().get(`/api/games/${portal}`).set(bearer(demoToken))).body as Game;
    // (4 + 5 + 3) / 3 = 4,0
    expect(after).toMatchObject({ averageRating: 4, ratingsCount: 3, weeklyLogs: 1 });

    // "Quero jogar" não tem nota: conta na semana, mas não na média.
    const other = await registerUser('stats2');
    await api().post('/api/diary-entries').set(bearer(other.token)).send({
      gameId: portal,
      status: 'quero_jogar',
      platform: 'PC',
    });
    const last = (await api().get(`/api/games/${portal}`).set(bearer(demoToken))).body as Game;
    expect(last).toMatchObject({ averageRating: 4, ratingsCount: 3, weeklyLogs: 2 });
  });
});
