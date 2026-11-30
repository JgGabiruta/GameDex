/**
 * Tokens de sessão: JWT HS256 assinado com JWT_SECRET, `sub` = id do usuário.
 */
import jwt, { type SignOptions } from 'jsonwebtoken';

import { env } from '../config/env';

export function signAccessToken(userId: number): string {
  return jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  });
}

/** Devolve o id do usuário do token, ou `null` se for inválido/expirado. */
export function verifyAccessToken(token: string): number | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || !payload.sub || !/^\d+$/.test(payload.sub)) return null;
    const id = Number(payload.sub);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}
