/**
 * npm run db:reset — APAGA o banco da DATABASE_URL e o recria do zero:
 * remove o schema "public", reaplica as migrations e roda o seed.
 * Recusa-se a rodar com NODE_ENV=production.
 */
import pg from 'pg';

import { env } from '../src/config/env';
import { ensureDatabaseExists, startEmbeddedDatabase } from '../src/lib/embedded-db';
import { runOrThrow } from './run';

if (env.NODE_ENV === 'production') {
  console.error('[reset] Recusado: NODE_ENV=production. O reset apaga TODOS os dados.');
  process.exit(1);
}

const database = env.EMBEDDED_DB
  ? await startEmbeddedDatabase({ databaseUrl: env.DATABASE_URL, port: env.DB_PORT })
  : null;

let exitCode = 0;
try {
  await ensureDatabaseExists(env.DATABASE_URL);
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    console.log('[reset] Apagando o schema "public"...');
    await client.query('DROP SCHEMA IF EXISTS public CASCADE');
    await client.query('CREATE SCHEMA public');
  } finally {
    await client.end();
  }
  await runOrThrow('npx prisma migrate deploy');
  await runOrThrow('npx tsx prisma/seed.ts');
  console.log('\n[reset] Banco recriado com os dados de exemplo.');
} catch (error) {
  console.error('[reset] Falhou:', error instanceof Error ? error.message : error);
  exitCode = 1;
} finally {
  await database?.stop();
}
process.exitCode = exitCode;
