/** Controllers: só HTTP (lê a requisição, chama o service, responde). */
import type { Request, Response } from 'express';

import type { ListGamesQuery } from './games.schemas';
import * as gamesService from './games.service';

export async function list(req: Request, res: Response) {
  const query = req.query as ListGamesQuery;
  res.json(await gamesService.listGames(query));
}

export async function show(req: Request<{ id: string }>, res: Response) {
  res.json(await gamesService.getGame(req.params.id));
}
