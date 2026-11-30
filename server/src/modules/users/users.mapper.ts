/**
 * Usuário do banco → JSON do app (User). Nunca expõe senha_hash, e o e-mail
 * só aparece para o próprio usuário (privacidade).
 */
import type { UserDTO } from '../../domain/api-types';
import { toApiId } from '../../domain/ids';
import type { Prisma } from '../../generated/prisma/client';

export const userInclude = {
  seguindo: { select: { idSeguido: true }, orderBy: { dataSeguimento: 'asc' } },
  favoritos: { select: { idJogo: true }, orderBy: { posicao: 'asc' } },
  _count: { select: { seguidores: true, seguindo: true } },
} satisfies Prisma.UsuarioInclude;

export type UsuarioComRelacoes = Prisma.UsuarioGetPayload<{ include: typeof userInclude }>;

export function toUserDTO(usuario: UsuarioComRelacoes, viewerId: number): UserDTO {
  return {
    id: toApiId(usuario.id),
    name: usuario.nomeCompleto,
    username: usuario.username,
    email: usuario.id === viewerId ? usuario.email : '',
    avatarUrl: usuario.avatarUrl,
    bio: usuario.bio ?? '',
    followingIds: usuario.seguindo.map((s) => toApiId(s.idSeguido)),
    followersCount: usuario._count.seguidores,
    followingCount: usuario._count.seguindo,
    favoriteGameIds: usuario.favoritos.map((f) => toApiId(f.idJogo)),
  };
}
