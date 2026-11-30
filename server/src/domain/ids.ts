/**
 * IDs: no banco são inteiros (SERIAL); na API são strings ("12").
 * Um id malformado ("abc", "wishlist", "-1") é tratado como "não encontrado".
 */
import { notFound } from '../lib/http-error';

const MAX_INT4 = 2_147_483_647;

/** "12" → 12; qualquer coisa que não seja um inteiro positivo válido → null. */
export function tryParseId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return null;
  const id = Number(value);
  return id <= MAX_INT4 ? id : null;
}

/** Como `tryParseId`, mas lança 404 com a mensagem do recurso. */
export function parseIdOrNotFound(value: unknown, message: string): number {
  const id = tryParseId(value);
  if (id === null) throw notFound(message);
  return id;
}

export const toApiId = (id: number) => String(id);
export const toIso = (date: Date) => date.toISOString();
export const toIsoOrNull = (date: Date | null) => (date ? date.toISOString() : null);
