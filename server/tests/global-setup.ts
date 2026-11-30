/**
 * Preparação única antes de todos os testes (vitest globalSetup):
 *  - gera o Prisma Client se ainda não existir;
 *  - sobe o PostgreSQL embutido se ele não estiver rodando (e o para no fim);
 *  - cria o banco "gamedex_test" e aplica as migrations nele.
 * Cada arquivo de teste repopula o banco com o seed (ver helpers.ts).
 */
import fs from 'node:fs';
import path from 'node:path';

import { SERVER_ROOT } from '../src/config/paths';
import { ensureDatabaseExists, startEmbeddedDatabase } from '../src/lib/embedded-db';
import { runOrThrow } from '../scripts/run';
import { getTestEnv } from './test-env';

export default async function setup() {
  const testEnv = getTestEnv();
  const quietLog = () => undefined;

  if (!fs.existsSync(path.join(SERVER_ROOT, 'src', 'generated', 'prisma', 'client.ts'))) {
    await runOrThrow('npx prisma generate', { quiet: true });
  }

  const database = testEnv.embedded
    ? await startEmbeddedDatabase({
        databaseUrl: testEnv.databaseUrl,
        port: testEnv.dbPort,
        log: quietLog,
      })
    : null;

  try {
    await ensureDatabaseExists(testEnv.databaseUrl, quietLog);
    await runOrThrow('npx prisma migrate deploy', {
      quiet: true,
      env: { DATABASE_URL: testEnv.databaseUrl },
    });
  } catch (error) {
    await database?.stop();
    throw error;
  }

  return async () => {
    await database?.stop();
  };
}
