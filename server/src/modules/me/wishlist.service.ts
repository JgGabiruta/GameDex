/**
 * Lista de desejos ("Quero jogar") e sua sincronização com o diário.
 *
 * Regras (as mesmas do GameDexContext.tsx):
 *  1. Registrar (ou mudar o status para) "Quero Jogar" → entra na wishlist.
 *  2. Registrar (ou mudar o status para) Jogando/Concluído/Abandonado → sai
 *     da wishlist. Editar outros campos sem mudar o status não mexe nela.
 *  3. Remover um jogo da wishlist → apaga o registro "Quero Jogar" dele (se
 *     existir). Registros com outros status não são afetados.
 *  4. Adicionar à wishlist um jogo já concluído é permitido (ex.: rejogar).
 */
import type { WishlistDTO } from '../../domain/api-types';
import { MESSAGES, type GameStatus } from '../../domain/constants';
import { parseIdOrNotFound, toApiId } from '../../domain/ids';
import { notFound } from '../../lib/http-error';
import { prisma, type DbClient } from '../../lib/prisma';
import { toWishlistDTO } from './me.mapper';

export async function getWishlist(userId: number, db: DbClient = prisma): Promise<WishlistDTO> {
  const [items, usuario] = await Promise.all([
    db.listaDesejo.findMany({ where: { idUsuario: userId }, select: { idJogo: true, dataAdicao: true } }),
    db.usuario.findUnique({ where: { id: userId }, select: { listaDesejoAtualizadaEm: true } }),
  ]);
  return toWishlistDTO(items, usuario?.listaDesejoAtualizadaEm ?? null);
}

function touchWishlist(db: DbClient, userId: number, now: Date) {
  return db.usuario.update({ where: { id: userId }, data: { listaDesejoAtualizadaEm: now } });
}

/** Insere o jogo na wishlist se ainda não estiver lá. Devolve `true` se mudou algo. */
async function insertIntoWishlist(db: DbClient, userId: number, gameId: number, now: Date) {
  const { count } = await db.listaDesejo.createMany({
    data: [{ idUsuario: userId, idJogo: gameId, dataAdicao: now }],
    skipDuplicates: true,
  });
  if (count > 0) await touchWishlist(db, userId, now);
  return count > 0;
}

/**
 * Regras 1 e 2. Deve ser chamada (dentro da MESMA transação do registro)
 * apenas quando o registro é criado ou quando o status muda.
 */
export async function syncWishlistWithStatus(
  db: DbClient,
  userId: number,
  gameId: number,
  status: GameStatus,
  now: Date,
): Promise<void> {
  if (status === 'quero_jogar') {
    await insertIntoWishlist(db, userId, gameId, now);
    return;
  }
  const { count } = await db.listaDesejo.deleteMany({ where: { idUsuario: userId, idJogo: gameId } });
  if (count > 0) await touchWishlist(db, userId, now);
}

/** Adiciona à wishlist (idempotente). Regra 4: vale mesmo para jogos já concluídos. */
export async function addToWishlist(userId: number, rawGameId: string): Promise<WishlistDTO> {
  const gameId = parseIdOrNotFound(rawGameId, MESSAGES.gameNotFound);
  const jogo = await prisma.jogo.findUnique({ where: { id: gameId }, select: { id: true } });
  if (!jogo) throw notFound(MESSAGES.gameNotFound);

  await prisma.$transaction((tx) => insertIntoWishlist(tx, userId, gameId, new Date()));
  return getWishlist(userId);
}

/**
 * Remove da wishlist (idempotente). Regra 3: apaga também o registro
 * "Quero Jogar" do jogo, numa única transação.
 */
export async function removeFromWishlist(
  userId: number,
  rawGameId: string,
): Promise<{ wishlist: WishlistDTO; removedEntryId: string | null }> {
  const gameId = parseIdOrNotFound(rawGameId, MESSAGES.gameNotFound);
  const now = new Date();

  const removedEntryId = await prisma.$transaction(async (tx) => {
    const { count } = await tx.listaDesejo.deleteMany({ where: { idUsuario: userId, idJogo: gameId } });
    const wantToPlay = await tx.registroDiario.findFirst({
      where: { idUsuario: userId, idJogo: gameId, status: 'quero_jogar' },
      select: { id: true },
    });
    if (wantToPlay) await tx.registroDiario.delete({ where: { id: wantToPlay.id } });
    if (count > 0 || wantToPlay) await touchWishlist(tx, userId, now);
    return wantToPlay ? toApiId(wantToPlay.id) : null;
  });

  return { wishlist: await getWishlist(userId), removedEntryId };
}
