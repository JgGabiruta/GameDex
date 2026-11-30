/**
 * Validação de entrada com Zod (body, params e query).
 * Os dados validados SUBSTITUEM os originais (campos desconhecidos somem),
 * então os controllers só enxergam dados no formato esperado.
 * Um erro de validação vira 400 VALIDATION_ERROR (ver error-handler.ts).
 */
import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

interface RequestSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validate(schemas: RequestSchemas): RequestHandler {
  return (req, _res, next) => {
    if (schemas.params) {
      req.params = schemas.params.parse(req.params) as typeof req.params;
    }
    if (schemas.query) {
      // No Express 5 `req.query` é um getter: redefinimos a propriedade.
      Object.defineProperty(req, 'query', {
        value: schemas.query.parse(req.query),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    if (schemas.body) {
      req.body = schemas.body.parse(req.body ?? {});
    }
    next();
  };
}
