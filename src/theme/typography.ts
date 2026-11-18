/**
 * Tipografia do GameDex — fonte Inter (a do protótipo do Figma).
 *
 * As fontes são carregadas em App.tsx com `useFonts` (@expo-google-fonts/inter).
 * IMPORTANTE: com fontes customizadas cada peso é uma família diferente, então
 * os estilos abaixo usam só `fontFamily` (sem `fontWeight`) — no Android,
 * combinar os dois faz o sistema cair na fonte padrão.
 */
import type { TextStyle } from 'react-native';

import { colors } from './colors';

export const fontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const fontSize = {
  xxs: 10,
  xs: 11,
  sm: 12,
  md: 14,
  lg: 15,
  xl: 16,
  xxl: 18,
  xxxl: 20,
  display: 28,
} as const;

/** Estilos de texto prontos — `<Text style={textVariants.title}>`. */
export const textVariants = {
  /** Título grande das telas: "GameDex", "Explorar", "Listas", "Perfil". */
  display: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.display,
    lineHeight: 34,
    color: colors.textPrimary,
  },
  /** Subtítulo abaixo do título da tela: "Descubra sua próxima aventura." */
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  /** Títulos de seção: "Continue jogando", "Atividade dos amigos". */
  section: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.xxl,
    lineHeight: 24,
    color: colors.textPrimary,
  },
  /** Nome no perfil ("Alex Silva"), números das estatísticas. */
  heading: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.xxxl,
    lineHeight: 26,
    color: colors.textPrimary,
  },
  /** Título de card: "Hollow Knight", "Celeste", "Quero jogar". */
  title: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.xl,
    lineHeight: 22,
    color: colors.textPrimary,
  },
  /** Título menor (cards da grade, nome do autor no feed). */
  titleSm: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.md,
    lineHeight: 20,
    color: colors.textPrimary,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    lineHeight: 21,
    color: colors.textPrimary,
  },
  bodySecondary: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.md,
    lineHeight: 21,
    color: colors.textSecondary,
  },
  /** Rótulo de campo de formulário: "E-mail ou Nome de Usuário", "Senha". */
  label: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm + 1,
    lineHeight: 18,
    color: colors.textPrimary,
  },
  /** Metadados: "PC · 18 h jogadas", "2022 · RPG". */
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 16,
    color: colors.textSecondary,
  },
  /** Texto mínimo: "Jogos", "Seguidores", "0 / 2.000". */
  micro: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xxs,
    lineHeight: 13,
    color: colors.textMuted,
  },
  /** Link de texto: "Ver todos", "Esqueci minha senha", "Trocar". */
  link: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    lineHeight: 16,
    color: colors.textPrimary,
  },
  /** Texto de botões. A cor depende da variante (ver Button). */
  button: {
    fontFamily: fontFamily.semibold,
    fontSize: fontSize.md,
    lineHeight: 20,
    color: colors.onPrimary,
  },
  buttonSm: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.sm,
    lineHeight: 16,
    color: colors.textPrimary,
  },
  /** Rótulos da barra inferior. */
  tab: {
    fontFamily: fontFamily.medium,
    fontSize: fontSize.xxs,
    lineHeight: 13,
    color: colors.textMuted,
  },
  tabActive: {
    fontFamily: fontFamily.bold,
    fontSize: fontSize.xxs,
    lineHeight: 13,
    color: colors.textPrimary,
  },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textVariants;
