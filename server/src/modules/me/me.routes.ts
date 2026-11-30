import { Router } from 'express';

import { validate } from '../../middlewares/validate';
import * as controller from './me.controller';
import { favoritesBody, gameIdParams, listIdParams, updateProfileBody } from './me.schemas';

export const meRouter = Router();

meRouter.get('/', controller.show);
meRouter.patch('/', validate({ body: updateProfileBody }), controller.update);
meRouter.put('/favorites', validate({ body: favoritesBody }), controller.setFavorites);

meRouter.get('/wishlist', controller.wishlist);
meRouter.put('/wishlist/:gameId', validate({ params: gameIdParams }), controller.addToWishlist);
meRouter.delete('/wishlist/:gameId', validate({ params: gameIdParams }), controller.removeFromWishlist);

meRouter.get('/saved-lists', controller.savedLists);
meRouter.put('/saved-lists/:listId', validate({ params: listIdParams }), controller.saveList);
meRouter.delete('/saved-lists/:listId', validate({ params: listIdParams }), controller.unsaveList);

meRouter.get('/liked-entries', controller.likedEntries);
