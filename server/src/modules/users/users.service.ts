/**
 * Usuários: listagem/busca, perfil público e seguir/deixar de seguir.
 */
import type { UserDTO } from '../../domain/api-types';
import { MESSAGES } from '../../domain/constants';
import { parseIdOrNotFound } from '../../domain/ids';
import { normalizeText } from '../../domain/text';
import { badRequest, notFound } from '../../lib/http-error';
import { prisma, type DbClient } from '../../lib/prisma';
import { toUserDTO, userInclude } from './users.mapper';

/** Carrega um usuário no formato da API (ou lança 404). */
export async function loadUserDTO(
  userId: number,
  viewerId: number,
  db: DbClient = prisma,
): Promise<UserDTO> {
  const usuario = await db.usuario.findUnique({ where: { id: userId }, include: userInclude });
  if (!usuario) throw notFound(MESSAGES.userNotFound);
  return toUserDTO(usuario, viewerId);
}

/**
 * Sem `q`: todos os usuários (o app precisa deles para mostrar os autores do
 * feed e das listas). Com `q`: busca por nome ou @usuário, sem acentos e sem
 * incluir o próprio usuário (mesma regra do `searchUsers` do app).
 */
export async function listUsers(viewerId: number, q?: string): Promise<UserDTO[]> {
  const usuarios = await prisma.usuario.findMany({ include: userInclude, orderBy: { id: 'asc' } });
  let users = usuarios.map((u) => toUserDTO(u, viewerId));

  const query = q ? normalizeText(q).replace(/^@/, '') : '';
  if (query) {
    const viewer = String(viewerId);
    users = users.filter(
      (u) =>
        u.id !== viewer &&
        (normalizeText(u.name).includes(query) || normalizeText(u.username).includes(query)),
    );
  }
  return users;
}

export async function getUser(viewerId: number, rawId: string): Promise<UserDTO> {
  const id = parseIdOrNotFound(rawId, MESSAGES.userNotFound);
  return loadUserDTO(id, viewerId);
}

async function resolveFollowTarget(viewerId: number, rawId: string): Promise<number> {
  const targetId = parseIdOrNotFound(rawId, MESSAGES.userNotFound);
  const exists = await prisma.usuario.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!exists) throw notFound(MESSAGES.userNotFound);
  if (targetId === viewerId) throw badRequest('Você não pode seguir a si mesmo.');
  return targetId;
}

/** Segue o usuário (idempotente). Devolve o usuário seguido com os contadores atualizados. */
export async function follow(viewerId: number, rawId: string): Promise<UserDTO> {
  const targetId = await resolveFollowTarget(viewerId, rawId);
  await prisma.seguidor.createMany({
    data: [{ idSeguidor: viewerId, idSeguido: targetId, dataSeguimento: new Date() }],
    skipDuplicates: true,
  });
  return loadUserDTO(targetId, viewerId);
}

/** Deixa de seguir (idempotente). */
export async function unfollow(viewerId: number, rawId: string): Promise<UserDTO> {
  const targetId = await resolveFollowTarget(viewerId, rawId);
  await prisma.seguidor.deleteMany({ where: { idSeguidor: viewerId, idSeguido: targetId } });
  return loadUserDTO(targetId, viewerId);
}
