/**
 * Executa comandos com o banco no ar:
 *   tsx scripts/with-db.ts "prisma migrate dev" "tsx prisma/seed.ts"
 *
 * Com EMBEDDED_DB=true sobe o PostgreSQL embutido antes (ou reaproveita um
 * que já esteja rodando, ex.: o do `npm run dev`) e o para no final.
 */
import { env } from '../src/config/env';
import { ensureDatabaseExists, startEmbeddedDatabase } from '../src/lib/embedded-db';
import { runCommand } from './run';

const commands = process.argv.slice(2);
if (commands.length === 0) {
  console.error('Uso: tsx scripts/with-db.ts "<comando>" ["<comando>" ...]');
  process.exit(1);
}

const database = env.EMBEDDED_DB
  ? await startEmbeddedDatabase({ databaseUrl: env.DATABASE_URL, port: env.DB_PORT })
  : null;

let exitCode = 0;
const onSignal = async () => {
  await database?.stop().catch(() => undefined);
  process.exit(130);
};
process.on('SIGINT', () => void onSignal());
process.on('SIGTERM', () => void onSignal());

try {
  await ensureDatabaseExists(env.DATABASE_URL);
  for (const command of commands) {
    exitCode = await runCommand(command);
    if (exitCode !== 0) break;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  exitCode = 1;
}
await database?.stop().catch(() => undefined);
// Sem process.exit(): o processo termina sozinho com o código abaixo.
process.exitCode = exitCode;
