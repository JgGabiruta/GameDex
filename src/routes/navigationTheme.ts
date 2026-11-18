/**
 * Converte o tema do GameDex no formato que o React Navigation espera.
 * Pinta o fundo das telas, headers e cards com as cores do protótipo e evita
 * o "flash branco" durante as transições.
 */
import { DarkTheme, type Theme } from '@react-navigation/native';

import { colors, fontFamily } from '../theme';

export const navigationTheme: Theme = {
  ...DarkTheme, // mantém `dark: true`
  colors: {
    ...DarkTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.textPrimary,
    border: colors.border,
    notification: colors.primary,
  },
  // Na v7 o tema também define as fontes usadas pelos headers/abas nativos.
  fonts: {
    regular: { fontFamily: fontFamily.regular, fontWeight: 'normal' },
    medium: { fontFamily: fontFamily.medium, fontWeight: 'normal' },
    bold: { fontFamily: fontFamily.semibold, fontWeight: 'normal' },
    heavy: { fontFamily: fontFamily.bold, fontWeight: 'normal' },
  },
};
