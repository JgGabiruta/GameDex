import type { Request, Response } from 'express';

import { authUserId } from '../../middlewares/auth';
import type {
  CommentBody,
  ListEntriesQuery,
  SaveEntryBody,
  UpdateEntryBody,
} from './diary.schemas';
import * as diaryService from './diary.service';

type WithId = Request<{ id: string }>;

export async function list(req: Request, res: Response) {
  res.json(await diaryService.listEntries(authUserId(req), req.query as ListEntriesQuery));
}

/** 201 quando o registro foi criado, 200 quando um existente foi atualizado. */
export async function save(req: Request, res: Response) {
  const { created, entry, wishlist } = await diaryService.saveEntry(
    authUserId(req),
    req.body as SaveEntryBody,
  );
  res.status(created ? 201 : 200).json({ entry, wishlist });
}

export async function update(req: WithId, res: Response) {
  res.json(
    await diaryService.updateEntry(authUserId(req), req.params.id, req.body as UpdateEntryBody),
  );
}

export async function remove(req: WithId, res: Response) {
  await diaryService.removeEntry(authUserId(req), req.params.id);
  res.status(204).end();
}

export async function like(req: WithId, res: Response) {
  res.json(await diaryService.likeEntry(authUserId(req), req.params.id));
}

export async function unlike(req: WithId, res: Response) {
  res.json(await diaryService.unlikeEntry(authUserId(req), req.params.id));
}

export async function listComments(req: WithId, res: Response) {
  res.json(await diaryService.listComments(authUserId(req), req.params.id));
}

export async function addComment(req: WithId, res: Response) {
  const { text } = req.body as CommentBody;
  res.status(201).json(await diaryService.addComment(authUserId(req), req.params.id, text));
}
