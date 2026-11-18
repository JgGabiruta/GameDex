/**
 * Utilitários de nota (0.5 a 5 estrelas, de meia em meia).
 */
import type { Rating } from '../types';

export const MIN_RATING = 0.5;
export const MAX_RATING = 5;
export const RATING_STEP = 0.5;

/** Todas as notas válidas, em ordem crescente (útil para montar seletores). */
export const RATING_VALUES: readonly Rating[] = [
  0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5,
] as const;

/** Type guard: o valor é exatamente uma nota válida? */
export function isValidRating(value: unknown): value is Rating {
  return typeof value === 'number' && (RATING_VALUES as readonly number[]).includes(value);
}

/**
 * Converte qualquer número em uma nota válida:
 *  - `null`, `undefined`, NaN, Infinity ou valores <= 0  → `null` (sem nota)
 *  - arredonda para o 0.5 mais próximo e limita entre 0.5 e 5.
 *
 * Ex.: 3.7 → 3.5 | 3.8 → 4 | 0.1 → 0.5 | 9 → 5 | 0 → null
 */
export function normalizeRating(value: number | null | undefined): Rating | null {
  if (value == null || !Number.isFinite(value) || value <= 0) return null;
  const rounded = Math.round(value / RATING_STEP) * RATING_STEP;
  const clamped = Math.min(MAX_RATING, Math.max(MIN_RATING, rounded));
  return clamped as Rating;
}

/**
 * Decompõe uma nota em estrelas cheias / meia / vazias para desenhar
 * o componente de estrelas. Ex.: 3.5 → { full: 3, half: true, empty: 1 }
 */
export function ratingToStars(rating: number | null): {
  full: number;
  half: boolean;
  empty: number;
} {
  const value = normalizeRating(rating) ?? 0;
  const full = Math.floor(value);
  const half = value - full === 0.5;
  const empty = MAX_RATING - full - (half ? 1 : 0);
  return { full, half, empty };
}

/** Formata a nota para exibição: 4.5 → "4,5" (pt-BR). */
export function formatRating(rating: number | null): string {
  if (rating == null) return '–';
  return rating.toLocaleString('pt-BR', {
    minimumFractionDigits: rating % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 1,
  });
}
