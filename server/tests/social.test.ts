import { beforeAll, describe, expect, it } from 'vitest';

import {
  api,
  bearer,
  DEMO,
  entryIdOf,
  expectError,
  gameIdOf,
  loginAs,
  prisma,
  registerUser,
  userIdOf,
  useSeededDatabase,
} from './helpers';

useSeededDatabase();

let demoToken: string;
beforeAll(async () => {
  demoToken = await loginAs(DEMO.email);
});

type Entry = { id: string; likesCount: number; commentsCount: number };
async function entryAs(token: string, entryId: string): Promise<Entry> {
  const res = await api().get('/api/diary-entries').set(bearer(token));
  const entry = (res.body as Entry[]).find((e) => e.id === entryId);
  if (!entry) throw new Error(`registro ${entryId} não visível`);
  return entry;
}

describe('curtidas', () => {
  it('o seed mantém os contadores dos mocks e a demo começa sem curtidas', async () => {
    // Celeste da Marina: 24 curtidas no mock → 4 curtidas reais (os outros
    // usuários, MENOS a demo) + 20 em curtidas_base.
    const f1 = await entryIdOf('marina.gg', 'Celeste');
    const rows = await prisma.interacaoResenha.count({
      where: { idRegistro: Number(f1), tipo: 'curtida' },
    });
    expect(rows).toBe(4);
    const registro = await prisma.registroDiario.findUniqueOrThrow({ where: { id: Number(f1) } });
    expect(registro.curtidasBase).toBe(20);
    expect((await entryAs(demoToken, f1)).likesCount).toBe(24);
    const marina = await loginAs('marina.gg');
    expect((await entryAs(marina, f1)).likesCount).toBe(24);
    // RDR2 do Pedro: 102 no mock.
    const rdr2 = await entryIdOf('pedroalves', 'Red Dead Redemption 2');
    expect((await entryAs(demoToken, rdr2)).likesCount).toBe(102);
    // Como nos mocks (likedEntryIds = { u1: [] }), a demo não curtiu nada.
    const liked = await api().get('/api/me/liked-entries').set(bearer(demoToken));
    expect(liked.body).toEqual([]);
    expect(
      await prisma.interacaoResenha.count({ where: { usuario: { username: DEMO.username }, tipo: 'curtida' } }),
    ).toBe(0);
  });

  it('likesCount = curtidas_base + curtidas reais de OUTRAS pessoas (a de quem pede fica de fora)', async () => {
    const f1 = await entryIdOf('marina.gg', 'Celeste');
    const like = await api().put(`/api/diary-entries/${f1}/like`).set(bearer(demoToken));
    expect(like.body).toEqual({ liked: true, likesCount: 24 });
    expect((await entryAs(demoToken, f1)).likesCount).toBe(24); // o app soma +1 (a própria)
    const marina = await loginAs('marina.gg');
    expect((await entryAs(marina, f1)).likesCount).toBe(25);
    const unlike = await api().delete(`/api/diary-entries/${f1}/like`).set(bearer(demoToken));
    expect(unlike.body).toEqual({ liked: false, likesCount: 24 });
    expect((await entryAs(marina, f1)).likesCount).toBe(24);
  });

  it('PUT/DELETE /like são idempotentes e o contador exclui quem pede', async () => {
    const { token, id } = await registerUser('curte');
    const entry = await entryIdOf('pedroalves', 'Red Dead Redemption 2');
    const before = (await entryAs(token, entry)).likesCount;

    const like1 = await api().put(`/api/diary-entries/${entry}/like`).set(bearer(token));
    const like2 = await api().put(`/api/diary-entries/${entry}/like`).set(bearer(token));
    expect(like1.body).toEqual({ liked: true, likesCount: before });
    expect(like2.body).toEqual({ liked: true, likesCount: before });
    expect(
      await prisma.interacaoResenha.count({
        where: { idRegistro: Number(entry), idUsuario: Number(id), tipo: 'curtida' },
      }),
    ).toBe(1);
    expect((await api().get('/api/me/liked-entries').set(bearer(token))).body).toEqual([entry]);

    // Para os outros, a curtida nova conta.
    expect((await entryAs(demoToken, entry)).likesCount).toBe(before + 1);

    const unlike1 = await api().delete(`/api/diary-entries/${entry}/like`).set(bearer(token));
    const unlike2 = await api().delete(`/api/diary-entries/${entry}/like`).set(bearer(token));
    expect(unlike1.body).toEqual({ liked: false, likesCount: before });
    expect(unlike2.body).toEqual({ liked: false, likesCount: before });
    expect((await api().get('/api/me/liked-entries').set(bearer(token))).body).toEqual([]);
  });

  it('não dá para curtir registro invisível (privado de outra pessoa)', async () => {
    const hidden = await entryIdOf('rafa_lima', 'Cyberpunk 2077');
    expectError(
      await api().put(`/api/diary-entries/${hidden}/like`).set(bearer(demoToken)),
      404,
      'NOT_FOUND',
      'Atividade não encontrada.',
    );
  });
});

describe('comentários', () => {
  it('lista e cria comentários; commentsCount acompanha', async () => {
    const f1 = await entryIdOf('marina.gg', 'Celeste');
    const list = await api().get(`/api/diary-entries/${f1}/comments`).set(bearer(demoToken));
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(6);
    expect(Object.keys(list.body[0]).sort()).toEqual(['createdAt', 'id', 'text', 'userId']);

    const created = await api()
      .post(`/api/diary-entries/${f1}/comments`)
      .set(bearer(demoToken))
      .send({ text: '  Que jornada!  ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ text: 'Que jornada!', userId: await userIdOf('alexjoga') });
    expect((await entryAs(demoToken, f1)).commentsCount).toBe(7);

    expectError(
      await api().post(`/api/diary-entries/${f1}/comments`).set(bearer(demoToken)).send({ text: '   ' }),
      400,
      'VALIDATION_ERROR',
      'Escreva um comentário.',
    );
    expectError(
      await api()
        .post(`/api/diary-entries/${f1}/comments`)
        .set(bearer(demoToken))
        .send({ text: 'x'.repeat(501) }),
      400,
      'VALIDATION_ERROR',
      'O comentário pode ter no máximo 500 caracteres.',
    );
  });
});

describe('usuários', () => {
  it('GET /users lista todos; e-mail só aparece para o próprio usuário', async () => {
    const res = await api().get('/api/users').set(bearer(demoToken));
    expect(res.status).toBe(200);
    const users = res.body as { username: string; email: string }[];
    expect(users.length).toBeGreaterThanOrEqual(6);
    for (const user of users) {
      expect(user.email).toBe(user.username === 'alexjoga' ? 'demo@gamedex.com' : '');
    }
    const marina = await api()
      .get(`/api/users/${await userIdOf('marina.gg')}`)
      .set(bearer(demoToken));
    expect(marina.body).toMatchObject({ name: 'Marina Costa', email: '', followersCount: 2 });
  });

  it('busca por nome/@usuário ignorando acentos e sem incluir a si mesmo', async () => {
    const res = await api().get('/api/users?q=MARÍNA').set(bearer(demoToken));
    expect((res.body as { username: string }[]).map((u) => u.username)).toEqual(['marina.gg']);
    const self = await api().get('/api/users?q=@alex').set(bearer(demoToken));
    expect(self.body).toEqual([]);
  });

  it('usuário inexistente ou id malformado → 404', async () => {
    expectError(await api().get('/api/users/99999').set(bearer(demoToken)), 404, 'NOT_FOUND', 'Usuário não encontrado.');
    expectError(await api().get('/api/users/u1').set(bearer(demoToken)), 404, 'NOT_FOUND');
  });

  it('seguir / deixar de seguir atualiza os contadores (idempotente)', async () => {
    const pedro = await userIdOf('pedroalves');
    const followed = await api().put(`/api/users/${pedro}/follow`).set(bearer(demoToken));
    expect(followed.status).toBe(200);
    expect(followed.body.followersCount).toBe(2); // Carla + demo
    const again = await api().put(`/api/users/${pedro}/follow`).set(bearer(demoToken));
    expect(again.body.followersCount).toBe(2);

    const me = await api().get('/api/me').set(bearer(demoToken));
    expect(me.body.followingIds).toContain(pedro);
    expect(me.body.followingCount).toBe(4);

    const unfollowed = await api().delete(`/api/users/${pedro}/follow`).set(bearer(demoToken));
    expect(unfollowed.body.followersCount).toBe(1);
    const meAfter = await api().get('/api/me').set(bearer(demoToken));
    expect(meAfter.body.followingIds).not.toContain(pedro);
  });

  it('não dá para seguir a si mesmo', async () => {
    const self = await userIdOf('alexjoga');
    expectError(
      await api().put(`/api/users/${self}/follow`).set(bearer(demoToken)),
      400,
      'VALIDATION_ERROR',
      'Você não pode seguir a si mesmo.',
    );
  });
});

describe('perfil e jogos favoritos', () => {
  it('PUT /me/favorites: no máximo 4, sem repetidos/inexistentes, na ordem enviada', async () => {
    const { token } = await registerUser('favs');
    const [a, b, c, d, e] = await Promise.all(
      ['Hades', 'Celeste', 'Portal 2', 'Journey', 'Balatro'].map(gameIdOf),
    );
    expectError(
      await api().put('/api/me/favorites').set(bearer(token)).send({ gameIds: [a, b, c, d, e] }),
      400,
      'VALIDATION_ERROR',
      'Escolha no máximo 4 jogos favoritos.',
    );
    const res = await api()
      .put('/api/me/favorites')
      .set(bearer(token))
      .send({ gameIds: [c, c, '99999', 'abc', a, b, a, d] });
    expect(res.status).toBe(200);
    expect(res.body.favoriteGameIds).toEqual([c, a, b, d]);

    const cleared = await api().put('/api/me/favorites').set(bearer(token)).send({ gameIds: [] });
    expect(cleared.body.favoriteGameIds).toEqual([]);
  });

  it('PATCH /me aplica as regras do updateProfile', async () => {
    const { token } = await registerUser('perfil');
    expectError(
      await api().patch('/api/me').set(bearer(token)).send({ name: '   ' }),
      400,
      'VALIDATION_ERROR',
      'O nome não pode ficar vazio.',
    );
    expectError(
      await api().patch('/api/me').set(bearer(token)).send({ bio: 'b'.repeat(161) }),
      400,
      'VALIDATION_ERROR',
      'A bio pode ter no máximo 160 caracteres.',
    );
    expectError(
      await api().patch('/api/me').set(bearer(token)).send({ avatarUrl: 'javascript:alert(1)' }),
      400,
      'VALIDATION_ERROR',
    );
    const ok = await api()
      .patch('/api/me')
      .set(bearer(token))
      .send({ name: ' Novo Nome ', bio: '  Jogando tudo.  ', avatarUrl: 'https://exemplo.com/a.png' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({
      name: 'Novo Nome',
      bio: 'Jogando tudo.',
      avatarUrl: 'https://exemplo.com/a.png',
    });
    const removed = await api().patch('/api/me').set(bearer(token)).send({ avatarUrl: null });
    expect(removed.body.avatarUrl).toBeNull();
    expect(removed.body.name).toBe('Novo Nome');
  });
});
