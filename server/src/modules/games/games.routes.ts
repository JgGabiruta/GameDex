import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './games.controller';
import { gameIdParams, listGamesQuery } from './games.schemas';

export const gamesRouter = Router();

gamesRouter.get('/', validate({ query: listGamesQuery }), controller.list);
gamesRouter.get('/:id', validate({ params: gameIdParams }), controller.show);
