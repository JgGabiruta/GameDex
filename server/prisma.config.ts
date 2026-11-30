/**
 * Configuração do Prisma CLI (Prisma 7).
 *
 * A URL do banco NÃO fica no schema.prisma: ela vem da variável DATABASE_URL
 * (arquivo .env). Se o .env ainda não existir (ex.: logo após o `npm install`
 * de um clone novo), usamos a URL padrão do PostgreSQL embutido, para que o
 * `prisma generate` do postinstall funcione mesmo assim.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

const root = path.dirname(fileURLToPath(import.meta.url));
loadEnv({ path: path.join(root, '.env'), quiet: true });

const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:54329/gamedex';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  },
});
