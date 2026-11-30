/**
 * Teste de fumaça "ponta a ponta": usa o PRÓPRIO cliente HTTP do app
 * (src/services/http.ts + src/services/gamedexApi.ts, que não dependem de
 * React Native/Expo) contra a API REAL rodando, e percorre os fluxos das telas.
 *
 * Pré-requisitos:
 *   - dependências do app instaladas na raiz (`npm install` na raiz: o
 *     cliente usa o axios de lá);
 *   - API no ar em outro terminal (`npm run dev`).
 *
 * Uso:  npm run smoke                     (API em http://localhost:3333/api)
 *       SMOKE_API_URL=http://192.168.0.10:3333/api npm run smoke
 *
 * O script cria um usuário novo (smoke_<timestamp>) e faz as alterações com
 * ele; registros e listas criados são apagados no final. A conta de
 * demonstração só é usada para leituras e volta ao estado original.
 */
import assert from 'node:assert/strict';

import { createGameDexApi, type GameDexApi } from '../../src/services/gamedexApi';
import {
  ApiError,
  createHttpClient,
  NETWORK_ERROR_MESSAGE,
  type HttpClient,
} from '../../src/services/http';
import type { DiaryEntry, Game, User } from '../../src/types';

const BASE_URL = (process.env.SMOKE_API_URL ?? 'http://localhost:3333/api').replace(/\/+$/, '');

// ---------------------------------------------------------------------------
// Infra mínima
// ---------------------------------------------------------------------------

interface Client {
  http: HttpClient;
  api: GameDexApi;
  token: string | null;
  unauthorizedCalls: number;
}

/** Um "app" isolado: cliente HTTP + token em memória (no app fica no SecureStore). */
function createClient(baseURL = BASE_URL): Client {
  const client = { token: null, unauthorizedCalls: 0 } as Client;
  client.http = createHttpClient({ baseURL, getToken: () => client.token });
  client.http.onUnauthorized(() => {
    client.unauthorizedCalls += 1;
  });
  client.api = createGameDexApi(client.http);
  return client;
}

let passed = 0;
const failures: string[] = [];

async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`  FAIL ${name}`);
    console.log(`       ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** Espera que a chamada falhe com ApiError (status e mensagem opcionais). */
async function expectApiError(
  promise: Promise<unknown>,
  expected: { status?: number | null; message?: string | RegExp; code?: string },
): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    assert.ok(error instanceof ApiError, `esperava ApiError, veio ${String(error)}`);
    if (expected.status !== undefined) assert.equal(error.status, expected.status);
    if (expected.code !== undefined) assert.equal(error.code, expected.code);
    if (typeof expected.message === 'string') assert.equal(error.message, expected.message);
    else if (expected.message) assert.match(error.message, expected.message);
    return error;
  }
  assert.fail('esperava erro da API, mas a chamada deu certo');
}

/** Carrega a sessão exatamente como `fetchSessionData` do GameDexContext. */
async function loadSession(api: GameDexApi) {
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

const isIsoDate = (value: string) => !Number.isNaN(Date.parse(value)) && value.includes('T');

function assertUserShape(user: User) {
  assert.equal(typeof user.id, 'string');
  assert.equal(typeof user.name, 'string');
  assert.equal(typeof user.username, 'string');
  assert.equal(typeof user.email, 'string');
  assert.ok(user.avatarUrl === null || typeof user.avatarUrl === 'string');
  assert.equal(typeof user.bio, 'string');
  assert.ok(Array.isArray(user.followingIds) && user.followingIds.every((id) => typeof id === 'string'));
  assert.equal(typeof user.followersCount, 'number');
  assert.equal(typeof user.followingCount, 'number');
  assert.ok(Array.isArray(user.favoriteGameIds));
  assert.ok(!('senhaHash' in user) && !('password' in user), 'a API não pode expor a senha');
}

function assertGameShape(game: Game) {
  assert.equal(typeof game.id, 'string');
  for (const key of ['title', 'coverUrl', 'bannerUrl', 'developer', 'publisher', 'synopsis'] as const) {
    assert.equal(typeof game[key], 'string', `game.${key}`);
  }
  assert.equal(typeof game.releaseYear, 'number');
  assert.ok(game.genres.length > 0 && game.platforms.length > 0);
  assert.ok(game.averageRating >= 0 && game.averageRating <= 5);
  assert.equal(typeof game.ratingsCount, 'number');
  assert.equal(typeof game.weeklyLogs, 'number');
}

function assertEntryShape(entry: DiaryEntry) {
  for (const key of ['id', 'userId', 'gameId', 'status', 'review', 'platform'] as const) {
    assert.equal(typeof entry[key], 'string', `entry.${key}`);
  }
  assert.ok(entry.rating === null || typeof entry.rating === 'number');
  assert.ok(entry.hoursPlayed === null || typeof entry.hoursPlayed === 'number');
  assert.equal(typeof entry.sharedToFeed, 'boolean');
  assert.equal(typeof entry.containsSpoilers, 'boolean');
  assert.ok(entry.startedAt === null || isIsoDate(entry.startedAt));
  assert.ok(entry.finishedAt === null || isIsoDate(entry.finishedAt));
  assert.equal(typeof entry.likesCount, 'number');
  assert.equal(typeof entry.commentsCount, 'number');
  assert.ok(isIsoDate(entry.createdAt) && isIsoDate(entry.updatedAt));
}

// ---------------------------------------------------------------------------
// Fluxos
// ---------------------------------------------------------------------------

async function main() {
  console.log(`\n[smoke] API: ${BASE_URL}\n`);

  const demo = createClient();
  const guest = createClient();
  const smoke = createClient();
  const stamp = Date.now().toString(36);
  const smokeUser = {
    name: 'Smoke Test',
    username: `smoke_${stamp}`,
    email: `smoke_${stamp}@exemplo.com`,
    password: 'segredo123',
  };

  // Estado compartilhado entre os passos.
  let demoSession!: Awaited<ReturnType<typeof loadSession>>;
  let smokeMe!: User;
  let targetGame!: Game;
  let entryId = '';
  let listId = '';
  let demoPublicListId = '';

  console.log('Autenticação');
  await step('GET /health responde ok', async () => {
    assert.deepEqual(await guest.api.health(), { status: 'ok' });
  });

  await step('login da conta demo por e-mail (maiúsculas ignoradas)', async () => {
    const res = await demo.api.auth.login('DEMO@gamedex.com', '123456');
    assert.ok(res.token.split('.').length === 3, 'token JWT');
    assertUserShape(res.user);
    assert.equal(res.user.username, 'alexjoga');
    assert.equal(res.user.email, 'demo@gamedex.com');
    demo.token = res.token;
  });

  await step('login da conta demo por @usuário', async () => {
    const res = await guest.api.auth.login('@AlexJoga', '123456');
    assert.equal(res.user.username, 'alexjoga');
  });

  await step('senha errada → mensagem do app e sem disparar onUnauthorized', async () => {
    await expectApiError(guest.api.auth.login('alexjoga', 'errada'), {
      status: 401,
      message: 'E-mail, usuário ou senha incorretos.',
    });
    assert.equal(guest.unauthorizedCalls, 0);
  });

  await step('login social simulado entra na conta demo', async () => {
    const res = await guest.api.auth.social('google');
    assert.equal(res.user.username, 'alexjoga');
  });

  await step('"esqueci minha senha" devolve e-mail mascarado', async () => {
    const res = await guest.api.auth.forgotPassword('alexjoga');
    assert.equal(res.email, 'd***@gamedex.com');
    await expectApiError(guest.api.auth.forgotPassword('ninguem.aqui'), {
      status: 404,
      message: 'Não encontramos uma conta com esses dados.',
    });
  });

  await step('carrega a sessão como o Contexto (8 chamadas em paralelo)', async () => {
    demoSession = await loadSession(demo.api);
    const { currentUser, users, games, diaryEntries, lists, wishlist } = demoSession;
    assertUserShape(currentUser);
    assert.equal(currentUser.email, 'demo@gamedex.com');
    assert.equal(users.length >= 6, true);
    users.forEach(assertUserShape);
    assert.ok(
      users.filter((u) => u.id !== currentUser.id).every((u) => u.email === ''),
      'e-mail dos outros usuários deve vir vazio',
    );
    assert.equal(games.length, 15);
    games.forEach(assertGameShape);
    diaryEntries.forEach(assertEntryShape);
    assert.ok(
      diaryEntries.every((e) => e.sharedToFeed || e.userId === currentUser.id),
      'só registros compartilhados ou próprios',
    );
    const sorted = [...diaryEntries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    assert.deepEqual(diaryEntries.map((e) => e.id), sorted.map((e) => e.id), 'mais recentes primeiro');
    assert.ok(lists.every((l) => l.isPublic || l.ownerId === currentUser.id));
    assert.ok(Array.isArray(wishlist.items));
    assert.ok(Array.isArray(demoSession.savedListIds));
    assert.ok(demoSession.likedEntryIds.every((id) => typeof id === 'string'));
    const publicList = lists.find((l) => l.ownerId === currentUser.id && l.isPublic);
    assert.ok(publicList, 'a conta demo tem uma lista pública');
    demoPublicListId = publicList.id;
  });

  await step('likesCount não conta a curtida de quem pede', async () => {
    // Um registro de outra pessoa que a demo ainda não curtiu (no seed ela não curtiu nada).
    const target = demoSession.diaryEntries.find(
      (e) => e.userId !== demoSession.currentUser.id && !demoSession.likedEntryIds.includes(e.id),
    );
    assert.ok(target, 'há registros de outras pessoas para curtir');
    const liked = await demo.api.diary.like(target.id);
    try {
      assert.equal(liked.likesCount, target.likesCount, 'a resposta não conta a curtida da demo');
      const viewer = createClient();
      viewer.token = (await viewer.api.auth.login('marina.gg', '123456')).token;
      const sameEntry = (await viewer.api.diary.list({ gameId: target.gameId })).find(
        (e) => e.id === target.id,
      );
      assert.ok(sameEntry);
      const marinaLiked = (await viewer.api.me.getLikedEntries()).includes(target.id) ? 1 : 0;
      // Vista pela Marina, a curtida da demo conta; vista pela demo, não.
      assert.equal(sameEntry.likesCount + marinaLiked, liked.likesCount + 1);
    } finally {
      await demo.api.diary.unlike(target.id);
    }
  });

  console.log('\nCadastro');
  await step('cadastro de usuário novo (201 + token)', async () => {
    const res = await smoke.api.auth.register({
      ...smokeUser,
      username: `@${smokeUser.username.toUpperCase()}`,
      email: smokeUser.email.toUpperCase(),
    });
    assertUserShape(res.user);
    assert.equal(res.user.username, smokeUser.username, 'usuário normalizado');
    assert.equal(res.user.email, smokeUser.email, 'e-mail normalizado');
    assert.equal(res.user.followersCount, 0);
    smoke.token = res.token;
    smokeMe = res.user;
  });

  await step('cadastro repetido → mensagens de conflito do app', async () => {
    await expectApiError(guest.api.auth.register({ ...smokeUser, username: `x${stamp}` }), {
      status: 409,
      message: 'Já existe uma conta com esse e-mail.',
    });
    await expectApiError(
      guest.api.auth.register({ ...smokeUser, email: `outro_${stamp}@exemplo.com` }),
      { status: 409, message: 'Esse nome de usuário já está em uso.' },
    );
  });

  await step('sessão do usuário novo começa vazia', async () => {
    const session = await loadSession(smoke.api);
    assert.equal(session.currentUser.id, smokeMe.id);
    assert.equal(session.diaryEntries.filter((e) => e.userId === smokeMe.id).length, 0);
    assert.deepEqual(session.wishlist, { items: [], updatedAt: '' });
    assert.deepEqual(session.savedListIds, []);
    assert.ok(session.users.some((u) => u.id === smokeMe.id), 'GET /users inclui o próprio usuário');
    targetGame = session.games[0]!;
  });

  console.log('\nDiário + wishlist');
  await step('salvar como "Quero jogar" coloca o jogo na wishlist (regra 1)', async () => {
    const { entry, wishlist } = await smoke.api.diary.save({
      gameId: targetGame.id,
      status: 'quero_jogar',
      platform: targetGame.platforms[0]!,
      rating: 4,
    });
    assertEntryShape(entry);
    assert.equal(entry.status, 'quero_jogar');
    assert.equal(entry.rating, null, '"Quero jogar" nunca tem nota');
    assert.equal(entry.userId, smokeMe.id);
    assert.ok(wishlist.items.some((i) => i.gameId === targetGame.id));
    assert.ok(isIsoDate(wishlist.updatedAt));
    entryId = entry.id;
  });

  await step('mudar para "Concluído" (upsert) tira da wishlist (regra 2) e preenche a data', async () => {
    const { entry, wishlist } = await smoke.api.diary.save({
      gameId: targetGame.id,
      status: 'zerado',
      platform: targetGame.platforms[0]!,
    });
    assert.equal(entry.id, entryId, 'mesmo registro (um por jogo por usuário)');
    assert.equal(entry.status, 'zerado');
    assert.ok(entry.finishedAt && isIsoDate(entry.finishedAt), 'finishedAt automático');
    assert.ok(!wishlist.items.some((i) => i.gameId === targetGame.id));
  });

  await step('nota + resenha + horas (normalizadas pelo servidor)', async () => {
    const before = await smoke.api.games.get(targetGame.id);
    const { entry } = await smoke.api.diary.save({
      gameId: targetGame.id,
      status: 'zerado',
      platform: targetGame.platforms[0]!,
      rating: 4.3,
      review: '   Excelente do começo ao fim.   ',
      hoursPlayed: 12.34,
      containsSpoilers: false,
    });
    assert.equal(entry.rating, 4.5);
    assert.equal(entry.review, 'Excelente do começo ao fim.');
    assert.equal(entry.hoursPlayed, 12.3);
    const after = await smoke.api.games.get(targetGame.id);
    assert.equal(after.ratingsCount, before.ratingsCount + 1, 'a nota entra na média da comunidade');
  });

  await step('PATCH do registro (undefined mantém, null limpa)', async () => {
    const { entry } = await smoke.api.diary.update(entryId, {
      hoursPlayed: null,
      containsSpoilers: true,
    });
    assert.equal(entry.hoursPlayed, null);
    assert.equal(entry.containsSpoilers, true);
    assert.equal(entry.rating, 4.5, 'nota mantida');
    assert.equal(entry.review, 'Excelente do começo ao fim.', 'resenha mantida');
  });

  await step('validações do diário com as mensagens do app', async () => {
    const unavailable = demoSession.games
      .flatMap((g) => (['PC', 'Mobile', 'Nintendo Switch'] as const).map((p) => ({ g, p })))
      .find(({ g, p }) => !g.platforms.includes(p));
    assert.ok(unavailable);
    await expectApiError(
      smoke.api.diary.save({ gameId: unavailable.g.id, status: 'jogando', platform: unavailable.p }),
      { status: 400, message: `${unavailable.g.title} não está disponível para ${unavailable.p}.` },
    );
    await expectApiError(smoke.api.diary.update(entryId, { review: 'a'.repeat(2001) }), {
      status: 400,
      message: 'A resenha pode ter no máximo 2.000 caracteres.',
    });
    await expectApiError(
      smoke.api.diary.update(entryId, {
        startedAt: '2024-05-10T00:00:00.000Z',
        finishedAt: '2024-05-01T00:00:00.000Z',
      }),
      { status: 400, message: 'A data de início não pode ser depois da data de término.' },
    );
  });

  await step('o registro aparece no feed/detalhes do jogo para outra pessoa', async () => {
    const entries = await demo.api.diary.list({ gameId: targetGame.id });
    assert.ok(entries.some((e) => e.id === entryId));
    await expectApiError(demo.api.diary.update(entryId, { review: 'invasão' }), {
      status: 403,
      message: 'Você só pode editar os seus registros.',
    });
    await expectApiError(demo.api.diary.remove(entryId), {
      status: 403,
      message: 'Você só pode remover os seus registros.',
    });
  });

  await step('wishlist: adicionar jogo concluído é permitido (regra 4) e remover não apaga o registro', async () => {
    const added = await smoke.api.me.addToWishlist(targetGame.id);
    assert.equal(added.items[0]?.gameId, targetGame.id);
    const again = await smoke.api.me.addToWishlist(targetGame.id);
    assert.equal(again.items.filter((i) => i.gameId === targetGame.id).length, 1, 'idempotente');
    const removed = await smoke.api.me.removeFromWishlist(targetGame.id);
    assert.equal(removed.removedEntryId, null, 'registro "Concluído" não é apagado');
    assert.ok(!removed.wishlist.items.some((i) => i.gameId === targetGame.id));
  });

  await step('remover da wishlist apaga o registro "Quero jogar" (regra 3)', async () => {
    const other = demoSession.games[1]!;
    const { entry, wishlist } = await smoke.api.diary.save({
      gameId: other.id,
      status: 'quero_jogar',
      platform: other.platforms[0]!,
    });
    assert.ok(wishlist.items.some((i) => i.gameId === other.id));
    const removed = await smoke.api.me.removeFromWishlist(other.id);
    assert.equal(removed.removedEntryId, entry.id);
    await expectApiError(smoke.api.diary.update(entry.id, { review: 'x' }), { status: 404 });
  });

  console.log('\nSocial');
  await step('curtir / descurtir o registro compartilhado de outra pessoa', async () => {
    const target = demoSession.diaryEntries.find(
      (e) => e.userId === demoSession.currentUser.id && e.sharedToFeed,
    );
    assert.ok(target, 'a demo tem um registro compartilhado');
    const liked = await smoke.api.diary.like(target.id);
    assert.equal(liked.liked, true);
    // likesCount = curtidas de OUTRAS pessoas (o app soma a própria curtida).
    assert.equal(liked.likesCount, target.likesCount, 'não conta a curtida de quem pede');
    assert.ok((await smoke.api.me.getLikedEntries()).includes(target.id));
    await smoke.api.diary.like(target.id); // idempotente
    const demoView = (await demo.api.diary.list({ userId: demoSession.currentUser.id })).find(
      (e) => e.id === target.id,
    );
    assert.equal(demoView?.likesCount, target.likesCount + 1, 'a demo vê a curtida nova');
    const unliked = await smoke.api.diary.unlike(target.id);
    assert.equal(unliked.liked, false);
    assert.ok(!(await smoke.api.me.getLikedEntries()).includes(target.id));
  });

  await step('comentários (API) incrementam commentsCount', async () => {
    const comment = await demo.api.diary.addComment(entryId, '  Boa!  ');
    assert.equal(comment.text, 'Boa!');
    assert.equal(comment.userId, demoSession.currentUser.id);
    const comments = await smoke.api.diary.listComments(entryId);
    assert.ok(comments.some((c) => c.id === comment.id));
    const mine = (await smoke.api.diary.list({ userId: smokeMe.id })).find((e) => e.id === entryId);
    assert.equal(mine?.commentsCount, 1);
  });

  await step('seguir / deixar de seguir atualiza os contadores', async () => {
    const demoId = demoSession.currentUser.id;
    const followed = await smoke.api.users.follow(demoId);
    assert.equal(followed.followersCount, demoSession.currentUser.followersCount + 1);
    assert.equal(followed.email, '', 'e-mail de outra pessoa não é exposto');
    assert.ok((await smoke.api.me.get()).followingIds.includes(demoId));
    const unfollowed = await smoke.api.users.unfollow(demoId);
    assert.equal(unfollowed.followersCount, demoSession.currentUser.followersCount);
    await expectApiError(smoke.api.users.follow(smokeMe.id), {
      status: 400,
      message: 'Você não pode seguir a si mesmo.',
    });
  });

  await step('busca de pessoas e jogos sem acentos', async () => {
    const people = await smoke.api.users.list('MARINA');
    assert.ok(people.some((u) => u.username === 'marina.gg'));
    const games = await smoke.api.games.list({ q: targetGame.title.slice(0, 4).toUpperCase() });
    assert.ok(games.some((g) => g.id === targetGame.id));
  });

  console.log('\nListas');
  await step('criar lista (título aparado, jogos sem repetição/inexistentes)', async () => {
    const [g1, g2, g3] = demoSession.games;
    const list = await smoke.api.lists.create({
      title: '  Zerados em 2026  ',
      description: 'Teste de fumaça',
      gameIds: [g1!.id, g2!.id, g1!.id, '999999'],
    });
    assert.equal(list.title, 'Zerados em 2026');
    assert.deepEqual(list.gameIds, [g1!.id, g2!.id]);
    assert.equal(list.isPublic, true);
    assert.equal(list.ownerId, smokeMe.id);
    listId = list.id;

    const appended = await smoke.api.lists.addGame(listId, g3!.id);
    assert.deepEqual(appended.gameIds, [g1!.id, g2!.id, g3!.id]);
    const removed = await smoke.api.lists.removeGame(listId, g2!.id);
    assert.deepEqual(removed.gameIds, [g1!.id, g3!.id]);
    const again = await smoke.api.lists.removeGame(listId, g2!.id);
    assert.deepEqual(again.gameIds, [g1!.id, g3!.id], 'idempotente');
    await expectApiError(smoke.api.lists.create({ title: '   ' }), {
      status: 400,
      message: 'Dê um nome para a lista.',
    });
  });

  await step('outra pessoa vê a lista pública e pode salvá-la; o dono não', async () => {
    assert.ok((await demo.api.lists.list()).some((l) => l.id === listId));
    assert.deepEqual(await demo.api.me.saveList(listId), [...demoSession.savedListIds, listId]);
    await expectApiError(smoke.api.me.saveList(listId), {
      status: 409,
      message: 'Essa lista já é sua.',
    });
    await expectApiError(demo.api.lists.update(listId, { title: 'Hack' }), {
      status: 403,
      message: 'Você só pode editar as suas listas.',
    });
  });

  await step('lista privada some para os outros (404) e não pode ser salva', async () => {
    const updated = await smoke.api.lists.update(listId, { isPublic: false });
    assert.equal(updated.isPublic, false);
    await expectApiError(demo.api.lists.get(listId), { status: 404, message: 'Lista não encontrada.' });
    assert.ok(!(await demo.api.lists.list()).some((l) => l.id === listId));
    // Quem já tinha salvo continua com o id, mas não consegue salvar de novo.
    await demo.api.me.unsaveList(listId);
    await expectApiError(demo.api.me.saveList(listId), {
      status: 403,
      message: 'Essa lista é privada.',
    });
    assert.equal((await smoke.api.lists.get(listId)).id, listId, 'o dono ainda vê');
  });

  await step('salvar / remover dos salvos a lista pública da demo', async () => {
    assert.deepEqual(await smoke.api.me.saveList(demoPublicListId), [demoPublicListId]);
    assert.deepEqual(await smoke.api.me.getSavedLists(), [demoPublicListId]);
    assert.deepEqual(await smoke.api.me.unsaveList(demoPublicListId), []);
  });

  await step('"wishlist" é só do app: /lists/wishlist → 404', async () => {
    await expectApiError(smoke.api.lists.get('wishlist'), { status: 404 });
  });

  console.log('\nPerfil');
  await step('jogos favoritos (máx. 4, sem repetição, na ordem)', async () => {
    const ids = demoSession.games.map((g) => g.id);
    await expectApiError(smoke.api.me.setFavorites(ids.slice(0, 5)), {
      status: 400,
      message: 'Escolha no máximo 4 jogos favoritos.',
    });
    const user = await smoke.api.me.setFavorites([ids[3]!, ids[1]!, ids[3]!, '999999']);
    assert.deepEqual(user.favoriteGameIds, [ids[3], ids[1]]);
  });

  await step('editar perfil (nome, bio, foto) com as validações do app', async () => {
    const user = await smoke.api.me.update({
      name: '  Smoke Atualizado ',
      bio: 'Testando a API.',
      avatarUrl: 'https://exemplo.com/foto.png',
    });
    assert.equal(user.name, 'Smoke Atualizado');
    assert.equal(user.bio, 'Testando a API.');
    assert.equal(user.avatarUrl, 'https://exemplo.com/foto.png');
    assert.equal(user.email, smokeUser.email);
    const cleared = await smoke.api.me.update({ avatarUrl: null });
    assert.equal(cleared.avatarUrl, null);
    assert.equal(cleared.bio, 'Testando a API.', 'bio mantida');
    await expectApiError(smoke.api.me.update({ bio: 'x'.repeat(161) }), {
      status: 400,
      message: 'A bio pode ter no máximo 160 caracteres.',
    });
    await expectApiError(smoke.api.me.update({ name: '   ' }), {
      status: 400,
      message: 'O nome não pode ficar vazio.',
    });
  });

  console.log('\nLimpeza e sessão');
  await step('apagar registro (204) e lista (204, some dos salvos)', async () => {
    await smoke.api.diary.remove(entryId);
    assert.ok(!(await smoke.api.diary.list({ userId: smokeMe.id })).some((e) => e.id === entryId));
    await smoke.api.lists.remove(listId);
    await expectApiError(smoke.api.lists.get(listId), { status: 404 });
    assert.ok(!(await demo.api.me.getSavedLists()).includes(listId));
  });

  await step('a conta demo continua igual ao início', async () => {
    const now = await loadSession(demo.api);
    assert.deepEqual(now.savedListIds, demoSession.savedListIds);
    assert.deepEqual(now.likedEntryIds.sort(), [...demoSession.likedEntryIds].sort());
    assert.equal(now.currentUser.followersCount, demoSession.currentUser.followersCount);
  });

  await step('token inválido → 401 "Sessão expirada" e dispara onUnauthorized', async () => {
    const bad = createClient();
    bad.token = `${demo.token!.slice(0, -4)}abcd`;
    await expectApiError(bad.api.me.get(), {
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Sessão expirada. Faça login novamente.',
    });
    assert.equal(bad.unauthorizedCalls, 1);
  });

  await step('sem token → 401 "Faça login para continuar."', async () => {
    const anon = createClient();
    await expectApiError(anon.api.games.list(), {
      status: 401,
      message: 'Faça login para continuar.',
    });
    assert.equal(anon.unauthorizedCalls, 0, 'sem token não derruba sessão');
  });

  await step('id malformado → 404', async () => {
    await expectApiError(demo.api.games.get('abc'), { status: 404, message: 'Jogo não encontrado.' });
  });

  await step('servidor fora do ar → mensagem de conexão do app', async () => {
    const offline = createClient('http://127.0.0.1:1/api');
    await expectApiError(offline.api.health(), {
      status: null,
      message: NETWORK_ERROR_MESSAGE,
    });
  });

  console.log(
    `\n[smoke] ${passed} passos ok, ${failures.length} com falha` +
      (failures.length ? `:\n  - ${failures.join('\n  - ')}` : '.'),
  );
  console.log(`[smoke] Usuário criado no banco: ${smokeUser.username} (senha ${smokeUser.password})\n`);
  process.exitCode = failures.length ? 1 : 0;
}

main().catch((error: unknown) => {
  console.error('[smoke] Erro inesperado:', error);
  process.exitCode = 1;
});
