import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { api, bearer, DEMO, expectError, loginAs, registerUser, useSeededDatabase } from './helpers';

useSeededDatabase();

describe('saúde e erros genéricos', () => {
  it('GET /api/health responde sem autenticação', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('rota inexistente devolve 404 no formato padrão', async () => {
    expectError(await api().get('/api/nao-existe'), 404, 'NOT_FOUND', 'Rota não encontrada.');
  });

  it('JSON malformado devolve 400', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"identifier": ');
    expectError(res, 400, 'VALIDATION_ERROR', 'O corpo da requisição não é um JSON válido.');
  });
});

describe('POST /api/auth/login', () => {
  it('entra com o e-mail da conta demo', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: DEMO.email, password: '123456' });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({
      name: 'Alex Silva',
      username: 'alexjoga',
      email: 'demo@gamedex.com',
      avatarUrl: null,
      followersCount: 3,
      followingCount: 3,
    });
    expect(res.body.user.followingIds).toHaveLength(3);
    expect(res.body.user.favoriteGameIds).toHaveLength(4);
  });

  it('entra com o nome de usuário (maiúsculas e "@" são ignorados)', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: ' @AlexJoga ', password: '123456' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('alexjoga');
  });

  it('nunca devolve o hash da senha', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: DEMO.email, password: '123456' });
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/senha|password|\$2[aby]\$/i);
  });

  it('senha errada → 401 com a mensagem do app', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: DEMO.email, password: 'errada' });
    expectError(res, 401, 'UNAUTHORIZED', 'E-mail, usuário ou senha incorretos.');
  });

  it('usuário inexistente → mesma mensagem (não revela contas)', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: 'ninguem@x.com', password: '123456' });
    expectError(res, 401, 'UNAUTHORIZED', 'E-mail, usuário ou senha incorretos.');
  });

  it('campos vazios → 400', async () => {
    const res = await api().post('/api/auth/login').send({ identifier: '  ', password: '' });
    expectError(res, 400, 'VALIDATION_ERROR', 'Preencha e-mail/usuário e senha.');
    const missing = await api().post('/api/auth/login').send({});
    expectError(missing, 400, 'VALIDATION_ERROR', 'Preencha e-mail/usuário e senha.');
  });
});

describe('POST /api/auth/register', () => {
  it('cria a conta normalizando usuário e e-mail, e o token já funciona', async () => {
    const res = await api().post('/api/auth/register').send({
      name: '  Nova Pessoa ',
      username: '@Nova.Pessoa',
      email: ' NOVA@Exemplo.COM ',
      password: '123456',
    });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({
      name: 'Nova Pessoa',
      username: 'nova.pessoa',
      email: 'nova@exemplo.com',
      bio: '',
      avatarUrl: null,
      followingIds: [],
      followersCount: 0,
      followingCount: 0,
      favoriteGameIds: [],
    });

    const me = await api().get('/api/me').set(bearer(res.body.token));
    expect(me.status).toBe(200);
    expect(me.body.username).toBe('nova.pessoa');

    // E a senha cadastrada funciona no login por usuário.
    await loginAs('nova.pessoa', '123456');
  });

  it('e-mail repetido → 409', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'X', username: 'outro_nome', email: 'DEMO@gamedex.com', password: '123456' });
    expectError(res, 409, 'CONFLICT', 'Já existe uma conta com esse e-mail.');
  });

  it('nome de usuário repetido → 409', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'X', username: 'AlexJoga', email: 'novo@x.com', password: '123456' });
    expectError(res, 409, 'CONFLICT', 'Esse nome de usuário já está em uso.');
  });

  it('valida nome, usuário, e-mail e senha com as mensagens do app', async () => {
    const base = { name: 'Fulano', username: 'fulano', email: 'fulano@x.com', password: '123456' };
    const cases: [Record<string, string>, string][] = [
      [{ name: '   ' }, 'Informe seu nome.'],
      [{ username: 'ab' }, 'O nome de usuário deve ter de 3 a 20 caracteres: letras, números, "." ou "_".'],
      [{ username: 'com espaço' }, 'O nome de usuário deve ter de 3 a 20 caracteres: letras, números, "." ou "_".'],
      [{ email: 'sem-arroba' }, 'Informe um e-mail válido.'],
      [{ password: '123' }, 'A senha deve ter pelo menos 6 caracteres.'],
    ];
    for (const [override, message] of cases) {
      const res = await api().post('/api/auth/register').send({ ...base, ...override });
      expectError(res, 400, 'VALIDATION_ERROR', message);
    }
    const missing = await api().post('/api/auth/register').send({ username: 'x' });
    expectError(missing, 400, 'VALIDATION_ERROR', 'Informe seu nome.');
  });
});

describe('autenticação por token', () => {
  it('sem token → 401 "Faça login para continuar."', async () => {
    expectError(await api().get('/api/me'), 401, 'UNAUTHORIZED', 'Faça login para continuar.');
    expectError(await api().get('/api/games'), 401, 'UNAUTHORIZED', 'Faça login para continuar.');
  });

  it('token inválido → 401 "Sessão expirada..."', async () => {
    const res = await api().get('/api/me').set(bearer('isso.nao.e.um.jwt'));
    expectError(res, 401, 'UNAUTHORIZED', 'Sessão expirada. Faça login novamente.');
    const wrongScheme = await api().get('/api/me').set('Authorization', 'Basic abc');
    expectError(wrongScheme, 401, 'UNAUTHORIZED', 'Sessão expirada. Faça login novamente.');
  });

  it('token expirado ou assinado com outro segredo → 401', async () => {
    const secret = process.env.JWT_SECRET!;
    const expired = jwt.sign({ sub: '1', exp: Math.floor(Date.now() / 1000) - 60 }, secret);
    expectError(
      await api().get('/api/me').set(bearer(expired)),
      401,
      'UNAUTHORIZED',
      'Sessão expirada. Faça login novamente.',
    );
    const forged = jwt.sign({ sub: '1' }, 'outro-segredo-qualquer-1234567');
    expectError(await api().get('/api/me').set(bearer(forged)), 401, 'UNAUTHORIZED');
  });

  it('token de um usuário que não existe mais → 401', async () => {
    const token = jwt.sign({}, process.env.JWT_SECRET!, { subject: '999999', expiresIn: '1h' });
    expectError(
      await api().get('/api/me').set(bearer(token)),
      401,
      'UNAUTHORIZED',
      'Sessão expirada. Faça login novamente.',
    );
  });

  it('GET /api/me devolve o próprio usuário com e-mail', async () => {
    const token = await loginAs(DEMO.username);
    const res = await api().get('/api/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.email).toBe('demo@gamedex.com');
  });
});

describe('login social e "esqueci minha senha" (simulados)', () => {
  it('login social entra na conta demo', async () => {
    const res = await api().post('/api/auth/social').send({ provider: 'google' });
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('alexjoga');
    const invalid = await api().post('/api/auth/social').send({ provider: 'facebook' });
    expectError(invalid, 400, 'VALIDATION_ERROR', 'Provedor de login inválido.');
  });

  it('devolve o e-mail mascarado', async () => {
    const res = await api().post('/api/auth/forgot-password').send({ identifier: '@alexjoga' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ email: 'd***@gamedex.com' });
  });

  it('conta inexistente → 404; campo vazio → 400', async () => {
    expectError(
      await api().post('/api/auth/forgot-password').send({ identifier: 'ninguem' }),
      404,
      'NOT_FOUND',
      'Não encontramos uma conta com esses dados.',
    );
    expectError(
      await api().post('/api/auth/forgot-password').send({ identifier: ' ' }),
      400,
      'VALIDATION_ERROR',
      'Digite seu e-mail ou usuário no campo acima.',
    );
  });
});

describe('limite de tentativas em /api/auth', () => {
  it('bloqueia com 429 depois do limite', async () => {
    const limited = createApp({ authRateLimit: { windowMs: 60_000, max: 2 }, logRequests: false });
    const body = { identifier: 'x', password: 'y' };
    expect((await request(limited).post('/api/auth/login').send(body)).status).toBe(401);
    expect((await request(limited).post('/api/auth/login').send(body)).status).toBe(401);
    const blocked = await request(limited).post('/api/auth/login').send(body);
    expectError(blocked, 429, 'TOO_MANY_REQUESTS');
    expect(blocked.headers['retry-after']).toBeDefined();
  });

  it('o usuário criado pelo helper consegue usar a API', async () => {
    const { token } = await registerUser('limite');
    expect((await api().get('/api/me').set(bearer(token))).status).toBe(200);
  });
});
