import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './lists.controller';
import {
  createListBody,
  listGameParams,
  listIdParams,
  listListsQuery,
  updateListBody,
} from './lists.schemas';

export const listsRouter = Router();

listsRouter.get('/', validate({ query: listListsQuery }), controller.list);
listsRouter.post('/', validate({ body: createListBody }), controller.create);
listsRouter.get('/:id', validate({ params: listIdParams }), controller.show);
listsRouter.patch('/:id', validate({ params: listIdParams, body: updateListBody }), controller.update);
listsRouter.delete('/:id', validate({ params: listIdParams }), controller.remove);
listsRouter.put('/:id/games/:gameId', validate({ params: listGameParams }), controller.addGame);
listsRouter.delete('/:id/games/:gameId', validate({ params: listGameParams }), controller.removeGame);
