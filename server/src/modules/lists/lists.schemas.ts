import { z } from 'zod';

export const listIdParams = z.object({ id: z.string() });
export const listGameParams = z.object({ id: z.string(), gameId: z.string() });

export const listListsQuery = z.object({
  q: z.string({ error: 'Busca inválida.' }).max(100, 'Busca longa demais.').optional(),
});

export const createListBody = z.object({
  title: z.string({ error: 'Dê um nome para a lista.' }),
  description: z.string({ error: 'Descrição inválida.' }).optional(),
  gameIds: z
    .array(z.string({ error: 'Jogo inválido.' }), { error: 'Lista de jogos inválida.' })
    .max(500, 'A lista pode ter no máximo 500 jogos.')
    .optional(),
  isPublic: z.boolean({ error: 'Visibilidade inválida.' }).optional(),
});

export const updateListBody = z.object({
  title: z.string({ error: 'Dê um nome para a lista.' }).optional(),
  description: z.string({ error: 'Descrição inválida.' }).optional(),
  isPublic: z.boolean({ error: 'Visibilidade inválida.' }).optional(),
});

export type ListListsQuery = z.infer<typeof listListsQuery>;
export type CreateListBody = z.infer<typeof createListBody>;
export type UpdateListBody = z.infer<typeof updateListBody>;
