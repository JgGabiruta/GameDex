import type { Request, Response } from 'express';

import { authUserId } from '../../middlewares/auth';
import type { ListUsersQuery } from './users.schemas';
import * as usersService from './users.service';

export async function list(req: Request, res: Response) {
  const { q } = req.query as ListUsersQuery;
  res.json(await usersService.listUsers(authUserId(req), q));
}

export async function show(req: Request<{ id: string }>, res: Response) {
  res.json(await usersService.getUser(authUserId(req), req.params.id));
}

export async function follow(req: Request<{ id: string }>, res: Response) {
  res.json(await usersService.follow(authUserId(req), req.params.id));
}

export async function unfollow(req: Request<{ id: string }>, res: Response) {
  res.json(await usersService.unfollow(authUserId(req), req.params.id));
}
