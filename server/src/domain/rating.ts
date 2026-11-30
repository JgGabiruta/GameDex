/**
 * Nota de 0.5 a 5 estrelas, de meia em meia — mesma regra de
 * src/utils/rating.ts do app.
 */
export const MIN_RATING = 0.5;
export const MAX_RATING = 5;
export const RATING_STEP = 0.5;

/**
 * Converte qualquer número em uma nota válida:
 *  - `null`, `undefined`, NaN, Infinity ou valores <= 0 → `null` (sem nota)
 *  - arredonda para o 0.5 mais próximo e limita entre 0.5 e 5.
 * Ex.: 3.7 → 3.5 | 3.8 → 4 | 0.1 → 0.5 | 9 → 5 | 0 → null
 */
export function normalizeRating(value: number | null | undefined): number | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  const rounded = Math.round(value / RATING_STEP) * RATING_STEP;
  return Math.min(MAX_RATING, Math.max(MIN_RATING, rounded));
}
