/**
 * Formato das requisições do diário. Os TIPOS são validados aqui; as regras
 * (plataforma do jogo, tamanho da resenha, datas...) ficam em diary.rules.ts,
 * com as mesmas mensagens do app.
 */
import { z } from 'zod';

import { GAME_STATUSES, PLATFORMS } from '../../domain/constants';

const diaryFields = {
  rating: z.number({ error: 'A nota deve ficar entre 0,5 e 5 estrelas.' }).nullable().optional(),
  review: z.string({ error: 'Resenha inválida.' }).optional(),
  hoursPlayed: z.number({ error: 'Informe um número de horas válido.' }).nullable().optional(),
  sharedToFeed: z.boolean({ error: 'Valor inválido para "Compartilhar no feed".' }).optional(),
  containsSpoilers: z.boolean({ error: 'Valor inválido para "Contém spoilers".' }).optional(),
  startedAt: z.string({ error: 'Data inválida.' }).nullable().optional(),
  finishedAt: z.string({ error: 'Data inválida.' }).nullable().optional(),
};

const status = z.enum(GAME_STATUSES, { error: 'Status inválido.' });
const platform = z.enum(PLATFORMS, { error: 'Plataforma inválida.' });

/** POST /diary-entries (DiaryEntryInput do app). */
export const saveEntryBody = z.object({
  gameId: z.string({ error: 'Jogo não encontrado.' }),
  status,
  platform,
  ...diaryFields,
});

/** PATCH /diary-entries/:id (DiaryEntryChanges do app — o jogo não muda). */
export const updateEntryBody = z.object({
  status: status.optional(),
  platform: platform.optional(),
  ...diaryFields,
});

export const entryIdParams = z.object({ id: z.string() });

export const listEntriesQuery = z.object({
  gameId: z.string({ error: 'Filtro de jogo inválido.' }).optional(),
  userId: z.string({ error: 'Filtro de usuário inválido.' }).optional(),
});

export const commentBody = z.object({
  text: z.string({ error: 'Escreva um comentário.' }),
});

export type SaveEntryBody = z.infer<typeof saveEntryBody>;
export type UpdateEntryBody = z.infer<typeof updateEntryBody>;
export type ListEntriesQuery = z.infer<typeof listEntriesQuery>;
export type CommentBody = z.infer<typeof commentBody>;
