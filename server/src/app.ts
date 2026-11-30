/**
 * Monta a aplicação Express (sem abrir porta — isso fica no server.ts, o que
 * permite testar a API com o supertest).
 *
 * Camadas: rotas → controllers (HTTP) → services (regras, transações) → Prisma.
 */
import cors from 'cors';
import express from 'express';
import { z } from 'zod';

import { env, isTest } from './config/env';
import { requireAuth } from './middlewares/auth';
import { errorHandler, notFoundHandler } from './middlewares/error-handler';
import { rateLimit, type RateLimitOptions } from './middlewares/rate-limit';
import { requestLogger, securityHeaders } from './middlewares/security';
import { authRouter } from './modules/auth/auth.routes';
import { diaryRouter } from './modules/diary/diary.routes';
import { gamesRouter } from './modules/games/games.routes';
import { listsRouter } from './modules/lists/lists.routes';
import { meRouter } from './modules/me/me.routes';
import { usersRouter } from './modules/users/users.routes';

// Mensagens padrão do Zod em português.
z.config(z.locales.pt());

export interface AppOptions {
  /** Limite de tentativas em /api/auth (false = desligado). */
  authRateLimit?: RateLimitOptions | false;
  /** Loga cada requisição no console. */
  logRequests?: boolean;
}

const DEFAULT_AUTH_RATE_LIMIT: RateLimitOptions = { windowMs: 10 * 60 * 1000, max: 50 };

function corsOrigin(): cors.CorsOptions['origin'] {
  if (env.CORS_ORIGIN.trim() === '*') return true;
  return env.CORS_ORIGIN.split(',').map((origin) => origin.trim());
}

export function createApp(options: AppOptions = {}) {
  const { authRateLimit = isTest ? false : DEFAULT_AUTH_RATE_LIMIT, logRequests = !isTest } =
    options;

  const app = express();
  app.disable('x-powered-by');

  app.use(securityHeaders);
  app.use(cors({ origin: corsOrigin() }));
  app.use(express.json({ limit: '100kb' }));
  if (logRequests) app.use(requestLogger);

  // Público
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  if (authRateLimit) app.use('/api/auth', rateLimit(authRateLimit));
  app.use('/api/auth', authRouter);

  // Protegido por JWT
  app.use('/api/me', requireAuth, meRouter);
  app.use('/api/users', requireAuth, usersRouter);
  app.use('/api/games', requireAuth, gamesRouter);
  app.use('/api/diary-entries', requireAuth, diaryRouter);
  app.use('/api/lists', requireAuth, listsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
