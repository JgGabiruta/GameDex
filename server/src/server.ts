/**
 * Ponto de entrada da API.
 *  1. Com EMBEDDED_DB=true, sobe o PostgreSQL embutido (dados em .pgdata).
 *  2. Abre a porta HTTP em 0.0.0.0 (acessível pelo celular na mesma rede Wi-Fi).
 *  3. Encerra tudo com cuidado no Ctrl+C (fecha HTTP, Prisma e PostgreSQL).
 */
import os from 'node:os';

import { createApp } from './app';
import { env } from './config/env';
import { ensureDatabaseExists, startEmbeddedDatabase, type EmbeddedDatabase } from './lib/embedded-db';
import { prisma } from './lib/prisma';

/** IPs da máquina na rede local (para mostrar a URL que o app deve usar). */
function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((net): net is os.NetworkInterfaceInfo => !!net && net.family === 'IPv4' && !net.internal)
    .map((net) => net.address);
}

async function main() {
  let database: EmbeddedDatabase | null = null;
  if (env.EMBEDDED_DB) {
    database = await startEmbeddedDatabase({ databaseUrl: env.DATABASE_URL, port: env.DB_PORT });
    await ensureDatabaseExists(env.DATABASE_URL);
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    await prisma.usuario.count();
  } catch (error) {
    console.error(
      '\n[api] Não foi possível usar o banco de dados. Rode "npm run setup" (cria as tabelas e ' +
        'os dados de exemplo) e confira a DATABASE_URL no arquivo .env.\n',
    );
    await database?.stop();
    throw error;
  }

  const app = createApp();
  const server = app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`\n[api] GameDex API rodando na porta ${env.PORT}`);
    console.log(`[api]   Local:  http://localhost:${env.PORT}/api/health`);
    for (const ip of lanAddresses()) {
      console.log(`[api]   Rede:   http://${ip}:${env.PORT}/api   (use no celular)`);
    }
    console.log('[api] Conta de demonstração: demo@gamedex.com / 123456\n');
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[api] ${signal} recebido — encerrando...`);
    server.close();
    server.closeAllConnections();
    await prisma.$disconnect().catch(() => undefined);
    await database?.stop().catch(() => undefined);
    // Tudo fechado: o processo termina sozinho (com uma rede de segurança).
    process.exitCode = 0;
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error: unknown) => {
  console.error('[api] Falha ao iniciar:', error instanceof Error ? error.message : error);
  process.exit(1);
});
