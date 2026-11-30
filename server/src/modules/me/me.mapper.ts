/** Lista de desejos do banco (lista_desejo) → JSON do app (Wishlist). */
import type { WishlistDTO } from '../../domain/api-types';
import { toApiId, toIso } from '../../domain/ids';

export function toWishlistDTO(
  items: { idJogo: number; dataAdicao: Date }[],
  updatedAt: Date | null,
): WishlistDTO {
  return {
    items: [...items]
      .sort((a, b) => b.dataAdicao.getTime() - a.dataAdicao.getTime() || b.idJogo - a.idJogo)
      .map((item) => ({ gameId: toApiId(item.idJogo), addedAt: toIso(item.dataAdicao) })),
    updatedAt: updatedAt ? toIso(updatedAt) : '',
  };
}
