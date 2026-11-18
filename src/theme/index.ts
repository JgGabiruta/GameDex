/**
 * Ponto único de importação do tema:
 *   import { colors, spacing, textVariants } from '../theme';
 */
import { colors } from './colors';
import { layout, radius, spacing } from './spacing';
import { fontFamily, fontSize, textVariants } from './typography';

export const theme = {
  colors,
  spacing,
  radius,
  layout,
  fontFamily,
  fontSize,
  textVariants,
} as const;

export type Theme = typeof theme;

export * from './colors';
export * from './spacing';
export * from './typography';
