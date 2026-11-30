/**
 * Formato JSON devolvido pela API — idêntico aos tipos de src/types/index.ts
 * do app (campos em inglês, ids como string, datas ISO 8601).
 */
import type { GamePlatform, GameStatus } from './constants';

export interface UserDTO {
  id: string;
  name: string;
  username: string;
  /** Só é preenchido para o próprio usuário autenticado ("" para os demais). */
  email: string;
  avatarUrl: string | null;
  bio: string;
  followingIds: string[];
  followersCount: number;
  followingCount: number;
  favoriteGameIds: string[];
}

export interface GameDTO {
  id: string;
  title: string;
  coverUrl: string;
  bannerUrl: string;
  developer: string;
  publisher: string;
  releaseYear: number;
  genres: string[];
  platforms: GamePlatform[];
  synopsis: string;
  averageRating: number;
  ratingsCount: number;
  weeklyLogs: number;
}

export interface DiaryEntryDTO {
  id: string;
  userId: string;
  gameId: string;
  status: GameStatus;
  rating: number | null;
  review: string;
  platform: GamePlatform;
  hoursPlayed: number | null;
  sharedToFeed: boolean;
  containsSpoilers: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  /** Curtidas de OUTRAS pessoas (a curtida de quem pede é somada pelo app). */
  likesCount: number;
  commentsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GameListDTO {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  gameIds: string[];
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WishlistItemDTO {
  gameId: string;
  addedAt: string;
}

export interface WishlistDTO {
  /** Do mais recente para o mais antigo. */
  items: WishlistItemDTO[];
  /** '' se a lista de desejos nunca foi alterada. */
  updatedAt: string;
}

export interface CommentDTO {
  id: string;
  userId: string;
  text: string;
  createdAt: string;
}

export interface AuthResponseDTO {
  token: string;
  user: UserDTO;
}
