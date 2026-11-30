import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './users.controller';
import { listUsersQuery, userIdParams } from './users.schemas';

export const usersRouter = Router();

usersRouter.get('/', validate({ query: listUsersQuery }), controller.list);
usersRouter.get('/:id', validate({ params: userIdParams }), controller.show);
usersRouter.put('/:id/follow', validate({ params: userIdParams }), controller.follow);
usersRouter.delete('/:id/follow', validate({ params: userIdParams }), controller.unfollow);
