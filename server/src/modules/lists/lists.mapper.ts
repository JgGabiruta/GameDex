/** Lista do banco (lista + lista_jogo) → JSON do app (GameList). */
import type { GameListDTO } from '../../domain/api-types';
import { toApiId, toIso } from '../../domain/ids';
import type { Prisma } from '../../generated/prisma/client';

export const listInclude = {
  jogos: { select: { idJogo: true }, orderBy: { ordem: 'asc' } },
} satisfies Prisma.ListaInclude;

export type ListaComJogos = Prisma.ListaGetPayload<{ include: typeof listInclude }>;

export function toGameListDTO(lista: ListaComJogos): GameListDTO {
  return {
    id: toApiId(lista.id),
    ownerId: toApiId(lista.idUsuario),
    title: lista.titulo,
    description: lista.descricao,
    gameIds: lista.jogos.map((j) => toApiId(j.idJogo)),
    isPublic: lista.publica,
    createdAt: toIso(lista.dataCriacao),
    updatedAt: toIso(lista.dataAtualizacao),
  };
}
