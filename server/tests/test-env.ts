/**
 * Ambiente dos testes: usa um banco SEPARADO ("gamedex_test") no mesmo
 * servidor PostgreSQL, para nunca mexer nos dados do desenvolvimento.
 * Usado pelo vitest.config.ts e pelo global-setup.ts.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { config as loadEnv } from 'dotenv';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
loadEnv({ path: path.join(root, '.env'), quiet: true });

const DEFAULT_URL = 'postgresql://postgres:postgres@localhost:54329/gamedex';

export function getTestEnv() {
  const baseUrl = process.env.DATABASE_URL ?? DEFAULT_URL;
  let databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) {
    const url = new URL(baseUrl);
    url.pathname = '/gamedex_test';
    databaseUrl = url.toString();
  }
  const embedded = !['false', '0'].includes(process.env.EMBEDDED_DB ?? 'true');
  const dbPort = Number(process.env.DB_PORT ?? (new URL(baseUrl).port || 54329));

  return {
    databaseUrl,
    embedded,
    dbPort,
    /** Variáveis injetadas nos processos de teste. */
    vars: {
      NODE_ENV: 'test',
      DATABASE_URL: databaseUrl,
      EMBEDDED_DB: embedded ? 'true' : 'false',
      DB_PORT: String(dbPort),
      JWT_SECRET: 'segredo-dos-testes-automatizados-gamedex',
      JWT_EXPIRES_IN: '1h',
      CORS_ORIGIN: '*',
    },
  };
}
