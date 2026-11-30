/**
 * Conta de demonstração do GameDex.
 *
 * Os dados (jogos, usuários, diário, listas...) agora vêm da API: o catálogo
 * que antes ficava em mocks.ts virou o seed do banco
 * (server/prisma/seed-data.ts). No app sobrou só isto: as credenciais que
 * pré-preenchem a tela de Login em desenvolvimento.
 *
 * Também é possível entrar com o usuário "alexjoga" (mesma senha).
 */
export const DEMO_CREDENTIALS = {
  identifier: 'demo@gamedex.com',
  password: '123456',
} as const;
