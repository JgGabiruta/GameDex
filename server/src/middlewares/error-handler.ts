/**
 * Tratamento centralizado de erros. Toda resposta de erro tem o formato
 * { "error": { "code": string, "message": string } } e NUNCA expõe stack trace.
 */
import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

import { isTest } from '../config/env';
import { MESSAGES } from '../domain/constants';
import { Prisma } from '../generated/prisma/client';
import { HttpError, notFound } from '../lib/http-error';

/** Mensagem de um erro do Zod: as nossas já são frases prontas (terminam com "."). */
function zodMessage(error: ZodError): string {
  const issue = error.issues[0];
  if (!issue) return 'Dados inválidos.';
  if (issue.message.endsWith('.')) return issue.message;
  const field = issue.path.join('.');
  return field ? `Campo "${field}" inválido: ${issue.message}.` : `Dados inválidos: ${issue.message}.`;
}

function hasType(err: unknown): err is { type: string } {
  return (
    typeof err === 'object' && err !== null && typeof (err as { type?: unknown }).type === 'string'
  );
}

export function toHttpError(err: unknown): HttpError {
  if (err instanceof HttpError) return err;
  if (err instanceof ZodError) return new HttpError(400, 'VALIDATION_ERROR', zodMessage(err));

  // Erros do express.json (corpo malformado ou grande demais).
  if (hasType(err)) {
    if (err.type === 'entity.parse.failed') {
      return new HttpError(400, 'VALIDATION_ERROR', 'O corpo da requisição não é um JSON válido.');
    }
    if (err.type === 'entity.too.large') {
      return new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Os dados enviados são grandes demais.');
    }
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return new HttpError(
        409,
        'CONFLICT',
        'Esse registro já existe ou acabou de ser alterado. Tente novamente.',
      );
    }
    if (err.code === 'P2025') return new HttpError(404, 'NOT_FOUND', 'Registro não encontrado.');
    if (err.code === 'P2003') return new HttpError(400, 'VALIDATION_ERROR', 'Referência inválida.');
  }

  return new HttpError(500, 'INTERNAL', MESSAGES.internal);
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  const httpError = toHttpError(err);
  if (httpError.status >= 500 && !isTest) {
    // Log completo só no servidor; o cliente recebe apenas a mensagem genérica.
    console.error(`[erro] ${req.method} ${req.originalUrl}`, err);
  }
  res
    .status(httpError.status)
    .json({ error: { code: httpError.code, message: httpError.message } });
};

/** Rotas inexistentes. */
export const notFoundHandler: RequestHandler = () => {
  throw notFound('Rota não encontrada.');
};
