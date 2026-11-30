import { z } from 'zod';

export const userIdParams = z.object({ id: z.string() });

export const listUsersQuery = z.object({
  q: z.string({ error: 'Busca inválida.' }).max(100, 'Busca longa demais.').optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuery>;
