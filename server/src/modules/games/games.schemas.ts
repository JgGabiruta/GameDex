import { z } from 'zod';

export const gameIdParams = z.object({ id: z.string() });

export const listGamesQuery = z.object({
  q: z.string({ error: 'Busca inválida.' }).max(100, 'Busca longa demais.').optional(),
  genre: z.string({ error: 'Gênero inválido.' }).max(60, 'Gênero inválido.').optional(),
});

export type ListGamesQuery = z.infer<typeof listGamesQuery>;
