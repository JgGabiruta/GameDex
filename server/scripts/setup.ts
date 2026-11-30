/**
 * npm run setup — prepara tudo em um comando:
 *  1. cria o .env a partir do .env.example (com um JWT_SECRET aleatório);
 *  2. gera o Prisma Client;
 *  3. sobe o PostgreSQL embutido (se EMBEDDED_DB=true) e cria o banco;
 *  4. aplica as migrations (prisma migrate deploy);
 *  5. popula o banco com os dados de exemplo (seed) — SÓ se o banco estiver
 *     vazio (sem usuários) ou se for chamado com `--seed`; nunca em produção;
 *  6. para o PostgreSQL embutido.
 */
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';

import { ENV_EXAMPLE_FILE, ENV_FILE } from '../src/config/paths';
import { runOrThrow } from './run';

const EXAMPLE_SECRET_LINE = /^JWT_SECRET=troque-este-segredo-por-um-valor-longo-e-aleatorio\s*$/m;

function ensureEnvFile() {
  if (fs.existsSync(ENV_FILE)) {
    const current = fs.readFileSync(ENV_FILE, 'utf8');
    if (EXAMPLE_SECRET_LINE.test(current)) {
      // .env copiado à mão do .env.example: troca o segredo público por um aleatório.
      const secret = randomBytes(48).toString('hex');
      fs.writeFileSync(ENV_FILE, current.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
      console.log('[setup] JWT_SECRET de exemplo substituído por um valor aleatório.');
    } else {
      console.log('[setup] .env já existe — mantendo.');
    }
    return;
  }
  const example = fs.readFileSync(ENV_EXAMPLE_FILE, 'utf8');
  const secret = randomBytes(48).toString('hex');
  fs.writeFileSync(ENV_FILE, example.replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`));
  console.log('[setup] .env criado a partir do .env.example (JWT_SECRET aleatório gerado).');
}

async function main() {
  ensureEnvFile();
  await runOrThrow('npx prisma generate');

  // Importados só agora: dependem do .env criado acima.
  const { env } = await import('../src/config/env');
  const { ensureDatabaseExists, startEmbeddedDatabase } = await import('../src/lib/embedded-db');

  const database = env.EMBEDDED_DB
    ? await startEmbeddedDatabase({ databaseUrl: env.DATABASE_URL, port: env.DB_PORT })
    : null;
  try {
    await ensureDatabaseExists(env.DATABASE_URL);
    await runOrThrow('npx prisma migrate deploy');

    // O seed APAGA tudo (TRUNCATE): só roda num banco vazio, ou com --seed.
    const forceSeed = process.argv.includes('--seed');
    const { PrismaPg } = await import('@prisma/adapter-pg');
    const { PrismaClient } = await import('../src/generated/prisma/client');
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
    let hasUsers = false;
    try {
      hasUsers = (await prisma.usuario.count()) > 0;
    } finally {
      await prisma.$disconnect();
    }
    if (hasUsers && !forceSeed) {
      console.log(
        '[setup] Banco já tem dados — seed ignorado (use `npm run setup -- --seed` ou `npm run db:seed` para recriar os dados de exemplo).',
      );
    } else {
      if (env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== 'true') {
        console.log('[setup] NODE_ENV=production — seed ignorado (defina ALLOW_SEED=true para forçar).');
      } else {
        await runOrThrow('npx tsx prisma/seed.ts');
      }
    }
  } finally {
    await database?.stop();
  }

  console.log('\n[setup] Tudo pronto! Agora rode: npm run dev');
}

main().catch((error: unknown) => {
  console.error('\n[setup] Falhou:', error instanceof Error ? error.message : error);
  process.exit(1);
});
