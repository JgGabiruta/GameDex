/**
 * Variáveis de ambiente validadas com Zod.
 *
 * Lê o arquivo server/.env (sem sobrescrever variáveis já definidas no
 * processo) e falha cedo, com uma mensagem clara, se algo estiver faltando.
 */
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

import { ENV_FILE } from './paths';

loadEnv({ path: ENV_FILE, quiet: true });

export const DEFAULT_DATABASE_URL = 'postgresql://postgres:postgres@localhost:54329/gamedex';
export const EXAMPLE_JWT_SECRET = 'troque-este-segredo-por-um-valor-longo-e-aleatorio';

const booleanFromString = z
  .enum(['true', 'false', '1', '0'])
  .transform((value) => value === 'true' || value === '1');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3333),
    DATABASE_URL: z
      .string()
      .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL deve começar com postgresql://')
      .default(DEFAULT_DATABASE_URL),
    EMBEDDED_DB: booleanFromString.default(true),
    DB_PORT: z.coerce.number().int().min(1).max(65535).optional(),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET deve ter pelo menos 16 caracteres'),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    CORS_ORIGIN: z.string().default('*'),
  })
  .superRefine((value, ctx) => {
    // O valor de exemplo é público (está no .env.example): recusado em QUALQUER
    // ambiente, senão qualquer um na rede poderia forjar tokens.
    if (value.JWT_SECRET === EXAMPLE_JWT_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'troque o JWT_SECRET de exemplo (rode "npm run setup" para gerar um aleatório)',
      });
    }
  })
  .transform((value) => ({
    ...value,
    // Porta do banco embutido: DB_PORT ou, se ausente, a porta da DATABASE_URL.
    DB_PORT: value.DB_PORT ?? (Number(new URL(value.DATABASE_URL).port) || 54329),
  }));

export type Env = z.infer<typeof envSchema>;

/** Valida as variáveis (exportada para os testes). */
export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || '(env)'}: ${issue.message}`)
      .join('\n');
    throw new Error(
      `Variáveis de ambiente inválidas (confira o arquivo server/.env ou rode "npm run setup"):\n${problems}`,
    );
  }
  return result.data;
}

export const env = parseEnv();
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
