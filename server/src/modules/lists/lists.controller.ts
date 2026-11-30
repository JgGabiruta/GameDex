import type { Request, Response } from 'express';

import { authUserId } from '../../middlewares/auth';
import type { CreateListBody, ListListsQuery, UpdateListBody } from './lists.schemas';
import * as listsService from './lists.service';

type WithId = Request<{ id: string }>;
type WithGame = Request<{ id: string; gameId: string }>;

export async function list(req: Request, res: Response) {
  const { q } = req.query as ListListsQuery;
  res.json(await listsService.listLists(authUserId(req), q));
}

export async function show(req: WithId, res: Response) {
  res.json(await listsService.getList(authUserId(req), req.params.id));
}

export async function create(req: Request, res: Response) {
  res.status(201).json(await listsService.createList(authUserId(req), req.body as CreateListBody));
}

export async function update(req: WithId, res: Response) {
  res.json(
    await listsService.updateList(authUserId(req), req.params.id, req.body as UpdateListBody),
  );
}

export async function remove(req: WithId, res: Response) {
  await listsService.deleteList(authUserId(req), req.params.id);
  res.status(204).end();
}

export async function addGame(req: WithGame, res: Response) {
  res.json(await listsService.addGame(authUserId(req), req.params.id, req.params.gameId));
}

export async function removeGame(req: WithGame, res: Response) {
  res.json(await listsService.removeGame(authUserId(req), req.params.id, req.params.gameId));
}
