/**
 * Controle manual do PostgreSQL embutido:
 *   npm run db:start          → sobe o banco e fica rodando até o Ctrl+C
 *                               (útil para conectar o DBeaver/pgAdmin ou o Prisma Studio)
 *   npx tsx scripts/db.ts stop → para um banco embutido que ficou rodando
 */
import { env } from '../src/config/env';
import {
  ensureDatabaseExists,
  startEmbeddedDatabase,
  stopOrphanCluster,
} from '../src/lib/embedded-db';

const action = process.argv[2] ?? 'start';

if (!env.EMBEDDED_DB) {
  console.log('[db] EMBEDDED_DB=false: o banco é externo, nada a fazer aqui.');
} else if (action === 'stop') {
  const stopped = await stopOrphanCluster();
  console.log(stopped ? '[db] PostgreSQL embutido parado.' : '[db] Nenhum banco embutido rodando.');
} else {
  await keepRunning();
}

async function keepRunning() {
  const database = await startEmbeddedDatabase({ databaseUrl: env.DATABASE_URL, port: env.DB_PORT });
  await ensureDatabaseExists(env.DATABASE_URL);
  console.log(`[db] Conecte em: ${env.DATABASE_URL.replace(/:[^:@/]+@/, ':****@')}`);
  console.log('[db] Pressione Ctrl+C para parar.');

  const stop = async () => {
    await database.stop();
    process.exit(0);
  };
  process.on('SIGINT', () => void stop());
  process.on('SIGTERM', () => void stop());
  // Mantém o processo vivo até o Ctrl+C.
  setInterval(() => undefined, 1 << 30);
}
