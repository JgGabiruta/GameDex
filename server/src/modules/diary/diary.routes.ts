import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './diary.controller';
import {
  commentBody,
  entryIdParams,
  listEntriesQuery,
  saveEntryBody,
  updateEntryBody,
} from './diary.schemas';

export const diaryRouter = Router();

const withId = validate({ params: entryIdParams });

diaryRouter.get('/', validate({ query: listEntriesQuery }), controller.list);
diaryRouter.post('/', validate({ body: saveEntryBody }), controller.save);
diaryRouter.patch('/:id', validate({ params: entryIdParams, body: updateEntryBody }), controller.update);
diaryRouter.delete('/:id', withId, controller.remove);

diaryRouter.put('/:id/like', withId, controller.like);
diaryRouter.delete('/:id/like', withId, controller.unlike);

diaryRouter.get('/:id/comments', withId, controller.listComments);
diaryRouter.post(
  '/:id/comments',
  validate({ params: entryIdParams, body: commentBody }),
  controller.addComment,
);
