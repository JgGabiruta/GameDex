import type { Request, Response } from 'express';

import { authUserId } from '../../middlewares/auth';
import { listLikedEntryIds } from '../diary/diary.service';
import type { FavoritesBody, UpdateProfileBody } from './me.schemas';
import * as meService from './me.service';
import * as wishlistService from './wishlist.service';

export async function show(req: Request, res: Response) {
  res.json(await meService.getMe(authUserId(req)));
}

export async function update(req: Request, res: Response) {
  res.json(await meService.updateProfile(authUserId(req), req.body as UpdateProfileBody));
}

export async function setFavorites(req: Request, res: Response) {
  const { gameIds } = req.body as FavoritesBody;
  res.json(await meService.setFavoriteGames(authUserId(req), gameIds));
}

export async function wishlist(req: Request, res: Response) {
  res.json(await wishlistService.getWishlist(authUserId(req)));
}

export async function addToWishlist(req: Request<{ gameId: string }>, res: Response) {
  res.json(await wishlistService.addToWishlist(authUserId(req), req.params.gameId));
}

export async function removeFromWishlist(req: Request<{ gameId: string }>, res: Response) {
  res.json(await wishlistService.removeFromWishlist(authUserId(req), req.params.gameId));
}

export async function savedLists(req: Request, res: Response) {
  res.json(await meService.getSavedListIds(authUserId(req)));
}

export async function saveList(req: Request<{ listId: string }>, res: Response) {
  res.json(await meService.saveList(authUserId(req), req.params.listId));
}

export async function unsaveList(req: Request<{ listId: string }>, res: Response) {
  res.json(await meService.unsaveList(authUserId(req), req.params.listId));
}

export async function likedEntries(req: Request, res: Response) {
  res.json(await listLikedEntryIds(authUserId(req)));
}
