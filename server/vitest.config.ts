import { defineConfig } from 'vitest/config';

import { getTestEnv } from './tests/test-env.ts';

const testEnv = getTestEnv();

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Sobe o PostgreSQL (se preciso), cria o banco de teste e aplica as migrations.
    globalSetup: ['tests/global-setup.ts'],
    // Os arquivos compartilham o mesmo banco: rodam um de cada vez.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 180_000,
    env: testEnv.vars,
  },
});
