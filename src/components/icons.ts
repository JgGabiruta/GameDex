/**
 * Ícones do protótipo.
 *
 * O Figma usa ícones de traço fino no estilo Lucide/Feather, então o app usa
 * o conjunto `Feather` do @expo/vector-icons. As exceções (controle de
 * videogame, logos Google/Apple) vêm de outros conjuntos — ver LoginScreen.
 */
import { Feather } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import type { GameStatus } from '../types';

export { Feather };

export type FeatherName = ComponentProps<typeof Feather>['name'];

/** Ícone de cada status (seletor "Status do jogo": ✓ Concluído). */
export const STATUS_ICONS: Record<GameStatus, FeatherName> = {
  jogando: 'play',
  zerado: 'check',
  abandonado: 'x',
  quero_jogar: 'bookmark',
};

/** Tamanhos de ícone usados no protótipo. */
export const ICON_SIZE = {
  sm: 16,
  md: 20,
  lg: 22,
  xl: 24,
} as const;
