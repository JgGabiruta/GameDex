/**
 * Limitador de requisições simples, em memória (janela fixa por IP).
 * Usado nas rotas de autenticação para dificultar ataques de força bruta.
 * Com vários servidores, troque por um armazenamento compartilhado (ex.: Redis).
 */
import type { RequestHandler } from 'express';

import { HttpError } from '../lib/http-error';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
}

export function rateLimit({ windowMs, max }: RateLimitOptions): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  let lastSweep = Date.now();

  return (req, res, next) => {
    const now = Date.now();
    if (now - lastSweep > windowMs) {
      for (const [key, value] of hits) if (value.resetAt <= now) hits.delete(key);
      lastSweep = now;
    }

    const key = req.ip ?? req.socket.remoteAddress ?? 'desconhecido';
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new HttpError(
        429,
        'TOO_MANY_REQUESTS',
        'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.',
      );
    }
    next();
  };
}
