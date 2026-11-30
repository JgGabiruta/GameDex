/**
 * Utilitários dos testes de integração (supertest + banco de teste real).
 */
import request from 'supertest';
import { afterAll, beforeAll, expect } from 'vitest';

import { seedDatabase } from '../prisma/seed';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

export const app = createApp({ authRateLimit: false, logRequests: false });
export const api = () => request(app);
export { prisma };

export const DEMO = { email: 'demo@gamedex.com', username: 'alexjoga', password: '123456' };

/** Repõe o banco com o seed antes dos testes do arquivo e desconecta no fim. */
export function useSeededDatabase() {
  beforeAll(async () => {
    await seedDatabase(prisma);
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export async function loginAs(identifier: string, password = DEMO.password): Promise<string> {
  const res = await api().post('/api/auth/login').send({ identifier, password });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.token as string;
}

let counter = 0;
/** Cria um usuário novo (estado limpo) e devolve o token e o id. */
export async function registerUser(prefix = 'teste') {
  counter += 1;
  const username = `${prefix}${Date.now().toString(36)}${counter}`.slice(0, 20);
  const res = await api()
    .post('/api/auth/register')
    .send({ name: `Usuário ${username}`, username, email: `${username}@teste.com`, password: 'senha123' });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { token: res.body.token as string, id: res.body.user.id as string, username };
}

/** Id (string) de um jogo pelo título. */
export async function gameIdOf(title: string): Promise<string> {
  const jogo = await prisma.jogo.findFirstOrThrow({ where: { titulo: title } });
  return String(jogo.id);
}

/** Id (string) de um usuário pelo @username. */
export async function userIdOf(username: string): Promise<string> {
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { username } });
  return String(usuario.id);
}

/** Id (string) do registro de um usuário para um jogo. */
export async function entryIdOf(username: string, title: string): Promise<string> {
  const registro = await prisma.registroDiario.findFirstOrThrow({
    where: { usuario: { username }, jogo: { titulo: title } },
  });
  return String(registro.id);
}

/** Id (string) de uma lista pelo título. */
export async function listIdOf(title: string): Promise<string> {
  const lista = await prisma.lista.findFirstOrThrow({ where: { titulo: title } });
  return String(lista.id);
}

/** Formato padrão de erro da API. */
export function expectError(
  res: { status: number; body: unknown },
  status: number,
  code: string,
  message?: string,
) {
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  const body = res.body as { error: { code: string; message: string } };
  expect(body.error.code).toBe(code);
  if (message !== undefined) expect(body.error.message).toBe(message);
  else expect(typeof body.error.message).toBe('string');
}
