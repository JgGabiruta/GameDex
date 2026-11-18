/**
 * Header.tsx — Cabeçalho padrão das telas, no estilo do protótipo:
 * título grande em negrito, subtítulo cinza logo abaixo e ícones à direita.
 *
 * Variantes:
 *  - 'screen' (abas): "Explorar / Descubra sua próxima aventura." + lupa.
 *  - 'modal'  (modais de tela cheia): "Registrar jogo" + X para fechar.
 *  - 'stack'  (telas empilhadas): barra superior com ← voltar e ações à
 *    direita; o título grande (opcional) vem embaixo da barra.
 *
 * O Header não tem padding lateral: use dentro de um conteúdo que já tenha
 * `paddingHorizontal: layout.screenPadding`.
 */
import type { ReactNode } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type AccessibilityState,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, layout, spacing, textVariants } from '../theme';
import { Feather, ICON_SIZE, type FeatherName } from './icons';

export interface HeaderAction {
  /**
   * Chave estável. Use quando o rótulo muda (ex.: botão de salvar que alterna
   * "Salvar lista" / "Remover das salvas"), para o botão não ser recriado e o
   * leitor de tela não perder o foco.
   */
  key?: string;
  /** Ícone Feather. */
  icon?: FeatherName;
  /** Ícone customizado (ex.: Ionicons preenchido) no lugar do Feather. */
  element?: ReactNode;
  onPress: () => void;
  /** Obrigatório: ícones sem texto precisam de rótulo para leitores de tela. */
  accessibilityLabel: string;
  /** Ex.: `{ selected: true }` para botões de alternar (salvar, curtir). */
  accessibilityState?: AccessibilityState;
}

export type HeaderVariant = 'screen' | 'modal' | 'stack';

export interface HeaderProps {
  title?: string;
  subtitle?: string;
  variant?: HeaderVariant;
  /** 'stack': ação da seta de voltar. */
  onBack?: () => void;
  /** 'modal': ação do X (fechar). */
  onClose?: () => void;
  /** Ícones à direita (sino, lupa, "+", "...", salvar...). */
  actions?: HeaderAction[];
  style?: StyleProp<ViewStyle>;
}

export function Header({
  title,
  subtitle,
  variant = 'screen',
  onBack,
  onClose,
  actions = [],
  style,
}: HeaderProps) {
  // No modal, o X entra como última ação à direita (como no protótipo).
  const rightActions: HeaderAction[] =
    variant === 'modal' && onClose
      ? [...actions, { icon: 'x', onPress: onClose, accessibilityLabel: 'Fechar' }]
      : actions;

  const isStack = variant === 'stack';

  return (
    <View
      style={[
        styles.container,
        isStack && styles.containerStack,
        // Barra "pelada" (só ← e ações, sem título): sem espaço extra embaixo.
        isStack && !title && !subtitle && styles.containerBare,
        style,
      ]}
    >
      {/* Barra superior das telas empilhadas: ← à esquerda, ações à direita */}
      {isStack ? (
        <View style={styles.topBar}>
          {onBack ? (
            <HeaderIcon
              action={{ icon: 'arrow-left', onPress: onBack, accessibilityLabel: 'Voltar' }}
            />
          ) : (
            <View />
          )}
          <ActionList actions={rightActions} />
        </View>
      ) : null}

      {title ? (
        <View style={styles.titleRow}>
          <Text
            style={[textVariants.display, styles.title]}
            accessibilityRole="header"
            numberOfLines={isStack ? 3 : 1}
          >
            {title}
          </Text>
          {!isStack ? <ActionList actions={rightActions} /> : null}
        </View>
      ) : null}

      {subtitle ? <Text style={[textVariants.subtitle, styles.subtitle]}>{subtitle}</Text> : null}
    </View>
  );
}

/** Fileira de ícones à direita. */
function ActionList({ actions }: { actions: HeaderAction[] }) {
  if (actions.length === 0) return null;
  return (
    <View style={styles.actions}>
      {actions.map((action, i) => (
        <HeaderIcon key={action.key ?? `action-${i}`} action={action} />
      ))}
    </View>
  );
}

function HeaderIcon({ action }: { action: HeaderAction }) {
  return (
    <Pressable
      onPress={action.onPress}
      hitSlop={spacing.md}
      accessibilityRole="button"
      accessibilityLabel={action.accessibilityLabel}
      accessibilityState={action.accessibilityState}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    >
      {action.element ?? (
        <Feather name={action.icon ?? 'circle'} size={ICON_SIZE.lg} color={colors.icon} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Medidas do protótipo: título logo abaixo da status bar e ~32pt entre o
  // subtítulo e o primeiro bloco da tela.
  container: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxxl,
  },
  containerStack: {
    paddingBottom: spacing.xxl,
  },
  containerBare: {
    paddingBottom: 0,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: layout.touchTarget,
    marginBottom: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flexShrink: 1,
  },
  subtitle: {
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  icon: {
    minWidth: layout.touchTarget - 12,
    minHeight: layout.touchTarget - 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.6,
  },
});
