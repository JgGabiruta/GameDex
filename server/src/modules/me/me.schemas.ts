import { z } from 'zod';

export const updateProfileBody = z.object({
  name: z.string({ error: 'O nome não pode ficar vazio.' }).optional(),
  bio: z.string({ error: 'Bio inválida.' }).optional(),
  avatarUrl: z
    .string({ error: 'Informe uma URL de foto válida (http ou https).' })
    .nullable()
    .optional(),
});

export const favoritesBody = z.object({
  gameIds: z
    .array(z.string({ error: 'Jogo inválido.' }), { error: 'Envie a lista de jogos favoritos.' })
    .max(50, 'Escolha no máximo 4 jogos favoritos.'),
});

export const gameIdParams = z.object({ gameId: z.string() });
export const listIdParams = z.object({ listId: z.string() });

export type UpdateProfileBody = z.infer<typeof updateProfileBody>;
export type FavoritesBody = z.infer<typeof favoritesBody>;
