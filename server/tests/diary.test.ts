import { beforeAll, describe, expect, it } from 'vitest';

import {
  api,
  bearer,
  DEMO,
  entryIdOf,
  expectError,
  gameIdOf,
  loginAs,
  registerUser,
  userIdOf,
  useSeededDatabase,
} from './helpers';

useSeededDatabase();

let demoToken: string;
const wishlistGameIds = async (token: string) =>
  ((await api().get('/api/me/wishlist').set(bearer(token))).body.items as { gameId: string }[]).map(
    (i) => i.gameId,
  );

beforeAll(async () => {
  demoToken = await loginAs(DEMO.email);
});

describe('GET /api/diary-entries (visibilidade)', () => {
  it('mostra compartilhados + os próprios, do mais recente ao mais antigo', async () => {
    const res = await api().get('/api/diary-entries').set(bearer(demoToken));
    expect(res.status).toBe(200);
    const entries = res.body as { id: string; updatedAt: string; sharedToFeed: boolean }[];
    // 18 registros no seed; o f7 (Rafael, não compartilhado) fica de fora.
    expect(entries).toHaveLength(17);
    const hidden = await entryIdOf('rafa_lima', 'Cyberpunk 2077');
    expect(entries.map((e) => e.id)).not.toContain(hidden);
    const dates = entries.map((e) => e.updatedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });

  it('o dono enxerga o próprio registro não compartilhado', async () => {
    const rafa = await loginAs('rafa_lima');
    const hidden = await entryIdOf('rafa_lima', 'Cyberpunk 2077');
    const res = await api().get('/api/diary-entries').set(bearer(rafa));
    expect((res.body as { id: string }[]).map((e) => e.id)).toContain(hidden);
  });

  it('filtra por jogo e por usuário, no formato DiaryEntry do app', async () => {
    const celeste = await gameIdOf('Celeste');
    const res = await api()
      .get(`/api/diary-entries?gameId=${celeste}`)
      .set(bearer(demoToken));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    const demoId = await userIdOf('alexjoga');
    const demoEntry = (res.body as { userId: string }[]).find((e) => e.userId === demoId);
    expect(demoEntry).toMatchObject({
      gameId: celeste,
      status: 'zerado',
      rating: 5,
      platform: 'PC',
      hoursPlayed: 11,
      sharedToFeed: true,
      containsSpoilers: false,
    });
    expect(Object.keys(demoEntry!).sort()).toEqual(
      [
        'id', 'userId', 'gameId', 'status', 'rating', 'review', 'platform', 'hoursPlayed',
        'sharedToFeed', 'containsSpoilers', 'startedAt', 'finishedAt', 'likesCount',
        'commentsCount', 'createdAt', 'updatedAt',
      ].sort(),
    );

    const byUser = await api().get(`/api/diary-entries?userId=${demoId}`).set(bearer(demoToken));
    expect(byUser.body).toHaveLength(8);
    const invalid = await api().get('/api/diary-entries?userId=abc').set(bearer(demoToken));
    expect(invalid.body).toEqual([]);
  });
});

describe('POST /api/diary-entries (upsert)', () => {
  it('cria (201) e depois ATUALIZA (200) o mesmo registro, mesclando campos', async () => {
    const { token } = await registerUser('upsert');
    const hades = await gameIdOf('Hades');

    const created = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: hades,
      status: 'jogando',
      platform: 'PC',
      rating: 3.7,
      review: '  Muito bom até agora.  ',
      hoursPlayed: 12.345,
    });
    expect(created.status).toBe(201);
    const entry = created.body.entry;
    expect(entry).toMatchObject({
      gameId: hades,
      status: 'jogando',
      rating: 3.5, // normalizado para meia estrela
      review: 'Muito bom até agora.',
      hoursPlayed: 12.3,
      sharedToFeed: true,
      containsSpoilers: false,
      finishedAt: null,
      likesCount: 0,
      commentsCount: 0,
    });
    expect(entry.startedAt).not.toBeNull(); // "Jogando" sem data → início = agora
    expect(created.body.wishlist).toEqual({ items: [], updatedAt: '' });

    const updated = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: hades,
      status: 'zerado',
      platform: 'Nintendo Switch',
    });
    expect(updated.status).toBe(200);
    expect(updated.body.entry.id).toBe(entry.id);
    expect(updated.body.entry).toMatchObject({
      status: 'zerado',
      platform: 'Nintendo Switch',
      rating: 3.5, // mantido (undefined = não mexer)
      review: 'Muito bom até agora.',
      startedAt: entry.startedAt,
    });
    expect(updated.body.entry.finishedAt).not.toBeNull(); // "Concluído" sem data → término = agora
    expect(updated.body.entry.createdAt).toBe(entry.createdAt);

    // null = limpar
    const cleared = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: hades,
      status: 'zerado',
      platform: 'PC',
      rating: null,
      hoursPlayed: null,
    });
    expect(cleared.body.entry).toMatchObject({ rating: null, hoursPlayed: null });
  });

  it('normaliza a nota como o app (0.2 → 0.5, 0 → sem nota, 4.8 → 5)', async () => {
    const { token } = await registerUser('nota');
    const celeste = await gameIdOf('Celeste');
    const send = (rating: number) =>
      api().post('/api/diary-entries').set(bearer(token)).send({
        gameId: celeste,
        status: 'zerado',
        platform: 'PC',
        rating,
      });
    expect((await send(0.2)).body.entry.rating).toBe(0.5);
    expect((await send(0)).body.entry.rating).toBeNull();
    expect((await send(4.8)).body.entry.rating).toBe(5);
    expectError(await send(6), 400, 'VALIDATION_ERROR', 'A nota deve ficar entre 0,5 e 5 estrelas.');
  });

  it('"Quero jogar" nunca tem nota', async () => {
    const { token } = await registerUser('semnota');
    const res = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: await gameIdOf('Journey'),
      status: 'quero_jogar',
      platform: 'PC',
      rating: 4,
    });
    expect(res.status).toBe(201);
    expect(res.body.entry.rating).toBeNull();
  });

  it('valida plataforma, status, resenha, horas e datas com as mensagens do app', async () => {
    const { token } = await registerUser('valida');
    const gow = await gameIdOf('God of War');
    const post = (body: Record<string, unknown>) =>
      api()
        .post('/api/diary-entries')
        .set(bearer(token))
        .send({ gameId: gow, status: 'zerado', platform: 'PC', ...body });

    expectError(
      await post({ platform: 'Nintendo Switch' }),
      400,
      'VALIDATION_ERROR',
      'God of War não está disponível para Nintendo Switch.',
    );
    expectError(await post({ platform: 'Atari 2600' }), 400, 'VALIDATION_ERROR', 'Plataforma inválida.');
    expectError(await post({ status: 'zerando' }), 400, 'VALIDATION_ERROR', 'Status inválido.');
    expectError(
      await post({ review: 'a'.repeat(2001) }),
      400,
      'VALIDATION_ERROR',
      'A resenha pode ter no máximo 2.000 caracteres.',
    );
    expect((await post({ review: `  ${'a'.repeat(2000)}  ` })).status).toBe(201);
    expectError(await post({ hoursPlayed: -1 }), 400, 'VALIDATION_ERROR', 'Informe um número de horas válido.');
    expectError(await post({ hoursPlayed: 10001 }), 400, 'VALIDATION_ERROR', 'Informe um número de horas válido.');
    expectError(await post({ startedAt: 'ontem' }), 400, 'VALIDATION_ERROR', 'Data inválida.');
    // Datas que o JS aceita mas o PostgreSQL não guarda: 400, nunca 500.
    for (const date of ['0000-01-01', '-005000-01-01T00:00:00Z', '+200000-01-01T00:00:00Z', '1969-12-31T12:00:00Z', '2999-01-01']) {
      expectError(await post({ finishedAt: date }), 400, 'VALIDATION_ERROR', 'Data inválida.');
    }
    expectError(
      await post({ startedAt: '2026-05-10T00:00:00.000Z', finishedAt: '2026-05-01T00:00:00.000Z' }),
      400,
      'VALIDATION_ERROR',
      'A data de início não pode ser depois da data de término.',
    );
    expectError(
      await post({ gameId: '99999' }),
      404,
      'NOT_FOUND',
      'Jogo não encontrado.',
    );
    expectError(await post({ gameId: 'g1' }), 404, 'NOT_FOUND', 'Jogo não encontrado.');
  });
});

describe('sincronização Diário ↔ Wishlist', () => {
  it('regra 1: registrar "Quero jogar" adiciona à wishlist (no topo)', async () => {
    const { token } = await registerUser('regra1');
    const stardew = await gameIdOf('Stardew Valley');
    const res = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: stardew,
      status: 'quero_jogar',
      platform: 'Mobile',
    });
    expect(res.status).toBe(201);
    expect(res.body.wishlist.items[0].gameId).toBe(stardew);
    expect(res.body.wishlist.updatedAt).not.toBe('');
  });

  it('regra 2: mudar o status para Jogando tira da wishlist', async () => {
    // Na conta demo, Balatro está na wishlist e não tem registro.
    const balatro = await gameIdOf('Balatro');
    expect(await wishlistGameIds(demoToken)).toContain(balatro);
    const res = await api().post('/api/diary-entries').set(bearer(demoToken)).send({
      gameId: balatro,
      status: 'jogando',
      platform: 'PC',
    });
    expect(res.status).toBe(201);
    expect(res.body.wishlist.items.map((i: { gameId: string }) => i.gameId)).not.toContain(balatro);
  });

  it('regra 4 + edição sem mudar status: wishlist não é mexida; mudar status volta a sincronizar', async () => {
    const { token } = await registerUser('regra4');
    const portal = await gameIdOf('Portal 2');
    const created = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: portal,
      status: 'zerado',
      platform: 'PC',
    });
    const entryId = created.body.entry.id as string;

    // Regra 4: adicionar à wishlist um jogo já concluído é permitido.
    const added = await api().put(`/api/me/wishlist/${portal}`).set(bearer(token));
    expect(added.status).toBe(200);
    expect(added.body.items.map((i: { gameId: string }) => i.gameId)).toEqual([portal]);
    // Idempotente: adicionar de novo não duplica nem muda a data.
    const again = await api().put(`/api/me/wishlist/${portal}`).set(bearer(token));
    expect(again.body).toEqual(added.body);

    // Editar a resenha (sem mudar o status) não tira da wishlist.
    const patched = await api()
      .patch(`/api/diary-entries/${entryId}`)
      .set(bearer(token))
      .send({ review: 'Rejogando com amigos.' });
    expect(patched.status).toBe(200);
    expect(patched.body.entry.review).toBe('Rejogando com amigos.');
    expect(patched.body.wishlist.items).toHaveLength(1);

    // Upsert sem mudar o status também não mexe.
    const upsert = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: portal,
      status: 'zerado',
      platform: 'PC',
      hoursPlayed: 9,
    });
    expect(upsert.status).toBe(200);
    expect(upsert.body.wishlist.items).toHaveLength(1);

    // Mudar o status para "Jogando" tira da wishlist (regra 2).
    const playing = await api()
      .patch(`/api/diary-entries/${entryId}`)
      .set(bearer(token))
      .send({ status: 'jogando' });
    expect(playing.body.entry.status).toBe('jogando');
    expect(playing.body.wishlist.items).toEqual([]);

    // E voltar para "Quero jogar" coloca de novo (regra 1) e zera a nota.
    const want = await api()
      .patch(`/api/diary-entries/${entryId}`)
      .set(bearer(token))
      .send({ status: 'quero_jogar', rating: 5 });
    expect(want.body.entry.rating).toBeNull();
    expect(want.body.wishlist.items.map((i: { gameId: string }) => i.gameId)).toEqual([portal]);
  });

  it('regra 3: tirar da wishlist apaga o registro "Quero jogar" (DELETE /me/wishlist)', async () => {
    const sekiro = await gameIdOf('Sekiro: Shadows Die Twice');
    const sekiroEntry = await entryIdOf('alexjoga', 'Sekiro: Shadows Die Twice');
    const res = await api().delete(`/api/me/wishlist/${sekiro}`).set(bearer(demoToken));
    expect(res.status).toBe(200);
    expect(res.body.removedEntryId).toBe(sekiroEntry);
    expect(res.body.wishlist.items.map((i: { gameId: string }) => i.gameId)).not.toContain(sekiro);

    const entries = await api()
      .get(`/api/diary-entries?gameId=${sekiro}&userId=${await userIdOf('alexjoga')}`)
      .set(bearer(demoToken));
    expect(entries.body).toEqual([]);

    // Idempotente.
    const again = await api().delete(`/api/me/wishlist/${sekiro}`).set(bearer(demoToken));
    expect(again.status).toBe(200);
    expect(again.body.removedEntryId).toBeNull();
  });

  it('regra 3 não afeta registros com outro status', async () => {
    const { token } = await registerUser('regra3');
    const journey = await gameIdOf('Journey');
    await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: journey,
      status: 'zerado',
      platform: 'PC',
    });
    await api().put(`/api/me/wishlist/${journey}`).set(bearer(token));
    const res = await api().delete(`/api/me/wishlist/${journey}`).set(bearer(token));
    expect(res.body.removedEntryId).toBeNull();
    expect(res.body.wishlist.items).toEqual([]);
    const mine = await api().get(`/api/diary-entries?gameId=${journey}`).set(bearer(token));
    expect((mine.body as { status: string }[]).some((e) => e.status === 'zerado')).toBe(true);
  });

  it('wishlist: jogo inexistente → 404; formato { items, updatedAt }', async () => {
    expectError(
      await api().put('/api/me/wishlist/99999').set(bearer(demoToken)),
      404,
      'NOT_FOUND',
      'Jogo não encontrado.',
    );
    const res = await api().get('/api/me/wishlist').set(bearer(demoToken));
    expect(Object.keys(res.body).sort()).toEqual(['items', 'updatedAt']);
    const dates = (res.body.items as { addedAt: string }[]).map((i) => i.addedAt);
    expect([...dates].sort().reverse()).toEqual(dates);
  });
});

describe('PATCH / DELETE /api/diary-entries/:id (só o dono)', () => {
  it('não deixa editar nem remover registros de outra pessoa', async () => {
    const marinaCeleste = await entryIdOf('marina.gg', 'Celeste');
    expectError(
      await api().patch(`/api/diary-entries/${marinaCeleste}`).set(bearer(demoToken)).send({ review: 'x' }),
      403,
      'FORBIDDEN',
      'Você só pode editar os seus registros.',
    );
    expectError(
      await api().delete(`/api/diary-entries/${marinaCeleste}`).set(bearer(demoToken)),
      403,
      'FORBIDDEN',
      'Você só pode remover os seus registros.',
    );
  });

  it('registro privado de outra pessoa é invisível (404); id malformado → 404', async () => {
    const hidden = await entryIdOf('rafa_lima', 'Cyberpunk 2077');
    expectError(
      await api().patch(`/api/diary-entries/${hidden}`).set(bearer(demoToken)).send({ review: 'x' }),
      404,
      'NOT_FOUND',
      'Registro não encontrado.',
    );
    expectError(
      await api().delete('/api/diary-entries/abc').set(bearer(demoToken)),
      404,
      'NOT_FOUND',
    );
  });

  it('PATCH valida a plataforma do jogo do registro', async () => {
    const celeste = await entryIdOf('alexjoga', 'Celeste');
    expectError(
      await api().patch(`/api/diary-entries/${celeste}`).set(bearer(demoToken)).send({ platform: 'PlayStation 5' }),
      400,
      'VALIDATION_ERROR',
      'Celeste não está disponível para PlayStation 5.',
    );
  });

  it('o dono remove o próprio registro (204)', async () => {
    const { token } = await registerUser('remove');
    const created = await api().post('/api/diary-entries').set(bearer(token)).send({
      gameId: await gameIdOf('Celeste'),
      status: 'abandonado',
      platform: 'PC',
    });
    const id = created.body.entry.id as string;
    const res = await api().delete(`/api/diary-entries/${id}`).set(bearer(token));
    expect(res.status).toBe(204);
    expectError(
      await api().patch(`/api/diary-entries/${id}`).set(bearer(token)).send({}),
      404,
      'NOT_FOUND',
    );
  });
});
