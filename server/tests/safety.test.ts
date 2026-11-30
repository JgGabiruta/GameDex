/**
 * Travas de segurança da configuração e dos scripts que apagam dados.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { EXAMPLE_JWT_SECRET, parseEnv } from '../src/config/env';
import { SERVER_ROOT } from '../src/config/paths';

const baseEnv = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:54329/gamedex',
  JWT_SECRET: 'um-segredo-qualquer-com-mais-de-16-caracteres',
};

describe('JWT_SECRET', () => {
  it.each(['development', 'test', 'production'])(
    'recusa o segredo de exemplo (público) com NODE_ENV=%s',
    (nodeEnv) => {
      expect(() => parseEnv({ ...baseEnv, NODE_ENV: nodeEnv, JWT_SECRET: EXAMPLE_JWT_SECRET })).toThrow(
        /JWT_SECRET: troque o JWT_SECRET de exemplo/,
      );
    },
  );

  it('aceita um segredo próprio e recusa segredos curtos', () => {
    expect(parseEnv(baseEnv).JWT_SECRET).toBe(baseEnv.JWT_SECRET);
    expect(() => parseEnv({ ...baseEnv, JWT_SECRET: 'curto' })).toThrow(/pelo menos 16/);
  });
});

describe('seed', () => {
  it('recusa rodar com NODE_ENV=production (apagaria todas as contas)', () => {
    const tsxCli = path.join(SERVER_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
    const result = spawnSync(process.execPath, [tsxCli, 'prisma/seed.ts'], {
      cwd: SERVER_ROOT,
      // URL inválida de propósito: se a trava falhar, o seed nem conecta.
      env: { ...process.env, NODE_ENV: 'production', ALLOW_SEED: '', DATABASE_URL: 'postgresql://x:x@127.0.0.1:1/x' },
      encoding: 'utf8',
      timeout: 60_000,
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('[seed] Recusado: NODE_ENV=production');
  });
});
