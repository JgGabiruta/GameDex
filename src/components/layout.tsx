/**
 * Componentes de LAYOUT do protótipo:
 *  - ScreenContainer: fundo + área segura.
 *  - (O cabeçalho das telas é o <Header>, em Header.tsx.)
 *  - SectionHeader: título de seção + link/contador à direita
 *    ("Continue jogando · Ver todos", "Suas coleções · 3 listas").
 *  - Card, TextDivider ("── ou continue com ──") e EmptyState.
 */
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type AccessibilityActionInfo,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, layout, radius, spacing, textVariants } from '../theme';

// ---------------------------------------------------------------------------
// ScreenContainer
// ---------------------------------------------------------------------------

export function ScreenContainer({
  children,
  edges = ['top'],
  style,
}: {
  children: ReactNode;
  /**
   * Abas: só 'top' (a barra inferior cuida do rodapé).
   * Telas fora das abas (modais, detalhes, login): ['top', 'bottom'].
   */
  edges?: Edge[];
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <SafeAreaView edges={edges} style={[styles.screen, style]}>
      {children}
    </SafeAreaView>
  );
}


// ---------------------------------------------------------------------------
// SectionHeader
// ---------------------------------------------------------------------------

export function SectionHeader({
  title,
  subtitle,
  actionLabel,
  onAction,
  rightText,
  style,
}: {
  title: string;
  /** Linha menor abaixo do título ("Esta semana"). */
  subtitle?: string;
  /** Link à direita ("Ver todos", "Editar"). */
  actionLabel?: string;
  onAction?: () => void;
  /** Texto informativo à direita, sem toque ("3 listas"). */
  rightText?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.sectionRow}>
        <Text style={textVariants.section} accessibilityRole="header">
          {title}
        </Text>
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} hitSlop={spacing.sm} accessibilityRole="link">
            <Text style={[textVariants.caption, { color: colors.textSecondary }]}>{actionLabel}</Text>
          </Pressable>
        ) : rightText ? (
          <Text style={textVariants.caption}>{rightText}</Text>
        ) : null}
      </View>
      {subtitle ? <Text style={[textVariants.caption, styles.sectionSubtitle]}>{subtitle}</Text> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

/** Superfície padrão dos cards (fundo cinza-escuro, borda sutil, raio 12). */
export function Card({
  children,
  onPress,
  onLongPress,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /**
   * Ações extras para leitores de tela. Um card tocável vira UM elemento
   * acessível e "esconde" botões internos — exponha-os aqui.
   */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
}) {
  if (!onPress && !onLongPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed, style]}
    >
      {children}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// TextDivider — "────── ou continue com ──────"
// ---------------------------------------------------------------------------

export function TextDivider({ label, style }: { label: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.dividerRow, style]}>
      <View style={styles.dividerLine} />
      <Text style={[textVariants.caption, styles.dividerLabel]}>{label}</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// EmptyState — "Você está em dia com seus amigos."
// ---------------------------------------------------------------------------

export function EmptyState({ message, style }: { message: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.empty, style]}>
      <Text style={[textVariants.caption, styles.emptyText]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  section: {
    marginBottom: spacing.md,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  sectionSubtitle: {
    marginTop: spacing.xxs,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    // 1px fixo: hairlineWidth (0,33pt em telas 3x) some contra o fundo escuro.
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  cardPressed: {
    opacity: 0.75,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.borderStrong,
  },
  dividerLabel: {
    color: colors.textSecondary,
  },
  empty: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
    color: colors.textSecondary,
    paddingHorizontal: layout.screenPadding,
  },
});
