/**
 * Autenticação por JWT: "Authorization: Bearer <token>".
 * Sem token → 401 "Faça login para continuar."
 * Token inválido/expirado (ou de um usuário que não existe mais)
 * → 401 "Sessão expirada. Faça login novamente."
 */
import type { Request, RequestHandler } from 'express';

import { MESSAGES } from '../domain/constants';
import { unauthorized } from '../lib/http-error';
import { verifyAccessToken } from '../lib/jwt';
import { prisma } from '../lib/prisma';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization?.trim();
  if (!header) throw unauthorized(MESSAGES.loginRequired);

  const [scheme, token, ...rest] = header.split(/\s+/);
  if (scheme?.toLowerCase() !== 'bearer' || !token || rest.length > 0) {
    throw unauthorized(MESSAGES.sessionExpired);
  }

  const userId = verifyAccessToken(token);
  if (userId === null) throw unauthorized(MESSAGES.sessionExpired);

  const exists = await prisma.usuario.findUnique({ where: { id: userId }, select: { id: true } });
  if (!exists) throw unauthorized(MESSAGES.sessionExpired);

  req.userId = userId;
  next();
};

/** Id do usuário autenticado (as rotas protegidas sempre passam por `requireAuth`). */
export function authUserId(req: Request): number {
  if (req.userId === undefined) throw unauthorized(MESSAGES.loginRequired);
  return req.userId;
}
