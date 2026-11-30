/**
 * Registro do diário (registro_diario) → JSON do app (DiaryEntry).
 */
import type { CommentDTO, DiaryEntryDTO } from '../../domain/api-types';
import type { GamePlatform, GameStatus } from '../../domain/constants';
import { toApiId, toIso, toIsoOrNull } from '../../domain/ids';
import type { Prisma } from '../../generated/prisma/client';

export const entryInclude = {
  plataformaJogada: { select: { nome: true } },
} satisfies Prisma.RegistroDiarioInclude;

export type RegistroComRelacoes = Prisma.RegistroDiarioGetPayload<{
  include: typeof entryInclude;
}>;

export interface EntryCounts {
  /** Curtidas de OUTRAS pessoas (sem a de quem está pedindo). */
  likes: number;
  comments: number;
}

export const NO_COUNTS: EntryCounts = { likes: 0, comments: 0 };

export const decimalToNumber = (value: Prisma.Decimal | null) =>
  value === null ? null : Number(value);

export function toDiaryEntryDTO(
  registro: RegistroComRelacoes,
  counts: EntryCounts = NO_COUNTS,
): DiaryEntryDTO {
  return {
    id: toApiId(registro.id),
    userId: toApiId(registro.idUsuario),
    gameId: toApiId(registro.idJogo),
    status: registro.status as GameStatus,
    rating: decimalToNumber(registro.nota),
    review: registro.resenha,
    // A plataforma só fica nula se for apagada do catálogo (ON DELETE SET NULL).
    platform: (registro.plataformaJogada?.nome ?? 'PC') as GamePlatform,
    hoursPlayed: decimalToNumber(registro.horasJogadas),
    sharedToFeed: registro.compartilhadoFeed,
    containsSpoilers: registro.contemSpoilers,
    startedAt: toIsoOrNull(registro.dataInicio),
    finishedAt: toIsoOrNull(registro.dataConclusao),
    // Curtidas de base (dados de exemplo) + curtidas reais de outras pessoas.
    likesCount: registro.curtidasBase + counts.likes,
    commentsCount: counts.comments,
    createdAt: toIso(registro.dataRegistro),
    updatedAt: toIso(registro.dataAtualizacao),
  };
}

export function toCommentDTO(interacao: {
  id: number;
  idUsuario: number;
  textoComentario: string | null;
  dataInteracao: Date;
}): CommentDTO {
  return {
    id: toApiId(interacao.id),
    userId: toApiId(interacao.idUsuario),
    text: interacao.textoComentario ?? '',
    createdAt: toIso(interacao.dataInteracao),
  };
}
