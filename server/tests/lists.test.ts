import { beforeAll, describe, expect, it } from 'vitest';

import {
  api,
  bearer,
  DEMO,
  expectError,
  gameIdOf,
  listIdOf,
  loginAs,
  prisma,
  registerUser,
  useSeededDatabase,
} from './helpers';

useSeededDatabase();

let demoToken: string;
beforeAll(async () => {
  demoToken = await loginAs(DEMO.email);
});

describe('GET /api/lists', () => {
  it('lista as públicas + próprias, das mais recentes às mais antigas', async () => {
    const res = await api().get('/api/lists').set(bearer(demoToken));
    expect(res.status).toBe(200);
    const lists = res.body as { title: string; updatedAt: string; gameIds: string[] }[];
    expect(lists).toHaveLength(5);
    expect(lists[0]!.title).toBe('Favoritos de todos os tempos');
    const dates = lists.map((l) => l.updatedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
    // gameIds na ordem da lista (Celeste, Hades, Portal 2, ...).
    expect(lists[0]!.gameIds.slice(0, 3)).toEqual(
      await Promise.all(['Celeste', 'Hades', 'Portal 2'].map(gameIdOf)),
    );
  });

  it('busca pelo título sem acentos; "wishlist" não é uma lista do servidor', async () => {
    const res = await api().get('/api/lists?q=plataformas').set(bearer(demoToken));
    expect((res.body as { title: string }[]).map((l) => l.title)).toEqual(['Plataformas desafiadores']);
    expectError(await api().get('/api/lists/wishlist').set(bearer(demoToken)), 404, 'NOT_FOUND', 'Lista não encontrada.');
  });
});

describe('CRUD de listas', () => {
  it('cria com título aparado, jogos sem repetição e só existentes, na ordem', async () => {
    const { token, id } = await registerUser('listas');
    const [hades, elden] = await Promise.all([gameIdOf('Hades'), gameIdOf('Elden Ring')]);
    const res = await api()
      .post('/api/lists')
      .set(bearer(token))
      .send({
        title: '  Minha lista  ',
        description: '  Teste  ',
        gameIds: [hades, hades, '99999', 'abc', elden],
        isPublic: false,
      });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      ownerId: id,
      title: 'Minha lista',
      description: 'Teste',
      gameIds: [hades, elden],
      isPublic: false,
    });

    const defaults = await api().post('/api/lists').set(bearer(token)).send({ title: 'Padrão' });
    expect(defaults.body).toMatchObject({ description: '', gameIds: [], isPublic: true });
  });

  it('valida o título com as mensagens do app', async () => {
    expectError(
      await api().post('/api/lists').set(bearer(demoToken)).send({ title: '   ' }),
      400,
      'VALIDATION_ERROR',
      'Dê um nome para a lista.',
    );
    expectError(
      await api().post('/api/lists').set(bearer(demoToken)).send({ title: 'x'.repeat(81) }),
      400,
      'VALIDATION_ERROR',
      'O nome pode ter no máximo 80 caracteres.',
    );
    expectError(
      await api().post('/api/lists').set(bearer(demoToken)).send({}),
      400,
      'VALIDATION_ERROR',
      'Dê um nome para a lista.',
    );
  });

  it('lista privada de outra pessoa é invisível (404) e não pode ser salva', async () => {
    const owner = await registerUser('privada');
    const created = await api()
      .post('/api/lists')
      .set(bearer(owner.token))
      .send({ title: 'Segredo', isPublic: false });
    const listId = created.body.id as string;

    expectError(await api().get(`/api/lists/${listId}`).set(bearer(demoToken)), 404, 'NOT_FOUND', 'Lista não encontrada.');
    const all = await api().get('/api/lists').set(bearer(demoToken));
    expect((all.body as { id: string }[]).map((l) => l.id)).not.toContain(listId);
    expectError(
      await api().put(`/api/me/saved-lists/${listId}`).set(bearer(demoToken)),
      403,
      'FORBIDDEN',
      'Essa lista é privada.',
    );
    // O dono enxerga normalmente.
    expect((await api().get(`/api/lists/${listId}`).set(bearer(owner.token))).status).toBe(200);
  });

  it('só o dono edita/remove (403 para listas públicas de outras pessoas)', async () => {
    const bia = await listIdOf('RPGs com as melhores escritas');
    const hades = await gameIdOf('Hades');
    expectError(
      await api().patch(`/api/lists/${bia}`).set(bearer(demoToken)).send({ title: 'Hack' }),
      403,
      'FORBIDDEN',
      'Você só pode editar as suas listas.',
    );
    expectError(await api().delete(`/api/lists/${bia}`).set(bearer(demoToken)), 403, 'FORBIDDEN');
    expectError(await api().put(`/api/lists/${bia}/games/${hades}`).set(bearer(demoToken)), 403, 'FORBIDDEN');
    expectError(await api().delete(`/api/lists/${bia}/games/${hades}`).set(bearer(demoToken)), 403, 'FORBIDDEN');
  });

  it('edita título/descrição/visibilidade e atualiza o updatedAt', async () => {
    const { token } = await registerUser('edita');
    const created = await api().post('/api/lists').set(bearer(token)).send({ title: 'Antes' });
    const res = await api()
      .patch(`/api/lists/${created.body.id}`)
      .set(bearer(token))
      .send({ title: ' Depois ', description: 'Nova', isPublic: false });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'Depois', description: 'Nova', isPublic: false });
    expect(res.body.updatedAt >= created.body.updatedAt).toBe(true);
    expect(res.body.createdAt).toBe(created.body.createdAt);
    expectError(
      await api().patch(`/api/lists/${created.body.id}`).set(bearer(token)).send({ title: '' }),
      400,
      'VALIDATION_ERROR',
      'Dê um nome para a lista.',
    );
  });

  it('adiciona no final (idempotente) e remove recompactando a ordem', async () => {
    const { token } = await registerUser('ordem');
    const [a, b, c, d] = await Promise.all(['Hades', 'Celeste', 'Portal 2', 'Journey'].map(gameIdOf));
    const created = await api().post('/api/lists').set(bearer(token)).send({ title: 'Ordem', gameIds: [a, b, c] });
    const listId = created.body.id as string;

    const added = await api().put(`/api/lists/${listId}/games/${d}`).set(bearer(token));
    expect(added.body.gameIds).toEqual([a, b, c, d]);
    const again = await api().put(`/api/lists/${listId}/games/${d}`).set(bearer(token));
    expect(again.body.gameIds).toEqual([a, b, c, d]);

    const removed = await api().delete(`/api/lists/${listId}/games/${b}`).set(bearer(token));
    expect(removed.body.gameIds).toEqual([a, c, d]);
    const rows = await prisma.listaJogo.findMany({
      where: { idLista: Number(listId) },
      orderBy: { ordem: 'asc' },
    });
    expect(rows.map((r) => r.ordem)).toEqual([1, 2, 3]);

    const noop = await api().delete(`/api/lists/${listId}/games/${b}`).set(bearer(token));
    expect(noop.body.gameIds).toEqual([a, c, d]);
    expectError(
      await api().put(`/api/lists/${listId}/games/99999`).set(bearer(token)),
      404,
      'NOT_FOUND',
      'Jogo não encontrado.',
    );
  });
});

describe('listas salvas', () => {
  it('regras de salvar: própria → erro; de outra pessoa → salva (idempotente) e remove', async () => {
    const [l1, l3, l4, l5] = await Promise.all(
      [
        'Favoritos de todos os tempos',
        'RPGs com as melhores escritas',
        'Plataformas desafiadores',
        'Para jogar com os amigos',
      ].map(listIdOf),
    );
    const saved = await api().get('/api/me/saved-lists').set(bearer(demoToken));
    expect(saved.body).toEqual([l3, l4]);

    expectError(
      await api().put(`/api/me/saved-lists/${l1}`).set(bearer(demoToken)),
      409,
      'CONFLICT',
      'Essa lista já é sua.',
    );

    const added = await api().put(`/api/me/saved-lists/${l5}`).set(bearer(demoToken));
    expect(added.body).toEqual([l3, l4, l5]);
    const again = await api().put(`/api/me/saved-lists/${l5}`).set(bearer(demoToken));
    expect(again.body).toEqual([l3, l4, l5]);

    const removed = await api().delete(`/api/me/saved-lists/${l3}`).set(bearer(demoToken));
    expect(removed.body).toEqual([l4, l5]);
    expectError(await api().put('/api/me/saved-lists/99999').set(bearer(demoToken)), 404, 'NOT_FOUND');
  });

  it('apagar a lista some dos "Salvas" de quem tinha salvado (cascata)', async () => {
    const owner = await registerUser('apaga');
    const created = await api().post('/api/lists').set(bearer(owner.token)).send({ title: 'Efêmera' });
    const listId = created.body.id as string;
    const { token: fan } = await registerUser('fan');
    expect((await api().put(`/api/me/saved-lists/${listId}`).set(bearer(fan))).body).toEqual([listId]);

    expect((await api().delete(`/api/lists/${listId}`).set(bearer(owner.token))).status).toBe(204);
    expect((await api().get('/api/me/saved-lists').set(bearer(fan))).body).toEqual([]);
    expectError(await api().get(`/api/lists/${listId}`).set(bearer(owner.token)), 404, 'NOT_FOUND');
  });
});
