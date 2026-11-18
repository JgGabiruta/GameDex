/**
 * Botões do protótipo:
 *  - Button "primary": claro com texto escuro ("Entrar", "Salvar registro",
 *    "+ Criar nova lista").
 *  - Button "secondary": escuro com borda ("Continuar com Google",
 *    "Atualizar progresso", "Editar").
 *  - Button "ghost": só texto.
 *  - IconButton: ícone solto (sino, lupa, "+", "X", "...").
 *  - TextLink: link de texto ("Esqueci minha senha", "Ver todos", "Trocar").
 */
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { colors, layout, radius, spacing, textVariants } from '../theme';
import { Feather, ICON_SIZE, type FeatherName } from './icons';

// ---------------------------------------------------------------------------
// Button
// ---------------------------------------------------------------------------

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'md' | 'sm';

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  leftElement,
  loading = false,
  disabled = false,
  style,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** 'md' = 48pt (botões de formulário); 'sm' = 32pt ("Editar", "Atualizar progresso"). */
  size?: ButtonSize;
  /** Ícone Feather à esquerda do texto ("+ Criar nova lista"). */
  icon?: FeatherName;
  /** Elemento livre à esquerda (ex.: logo do Google), no lugar de `icon`. */
  leftElement?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const isDisabled = disabled || loading;
  const contentColor = variant === 'primary' ? colors.onPrimary : colors.textPrimary;
  const textStyle: StyleProp<TextStyle> = [
    size === 'md' ? textVariants.button : textVariants.buttonSm,
    { color: contentColor },
  ];

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'md' ? styles.md : styles.sm,
        styles[variant],
        pressed && pressedStyles[variant],
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <View style={styles.content}>
          {leftElement ??
            (icon ? (
              <Feather name={icon} size={size === 'md' ? ICON_SIZE.md : ICON_SIZE.sm} color={contentColor} />
            ) : null)}
          <Text style={textStyle} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// IconButton
// ---------------------------------------------------------------------------

export function IconButton({
  name,
  onPress,
  accessibilityLabel,
  size = ICON_SIZE.lg,
  color = colors.icon,
  style,
}: {
  name: FeatherName;
  onPress: () => void;
  /** Obrigatório: ícones sem texto precisam de rótulo para leitores de tela. */
  accessibilityLabel: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={spacing.md}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }, style]}
    >
      <Feather name={name} size={size} color={color} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// TextLink
// ---------------------------------------------------------------------------

export function TextLink({
  label,
  onPress,
  bold = false,
  muted = false,
  style,
}: {
  label: string;
  onPress: () => void;
  /** Negrito, como "Cadastre-se". */
  bold?: boolean;
  /** Cinza, como "Ver todos" / "Opcional". */
  muted?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable onPress={onPress} hitSlop={spacing.sm} accessibilityRole="link">
      {({ pressed }) => (
        <Text
          style={[
            textVariants.link,
            bold && { fontFamily: textVariants.button.fontFamily },
            muted && { color: colors.textSecondary },
            pressed && { opacity: 0.6 },
            style,
          ]}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  md: { minHeight: layout.controlHeight },
  sm: { minHeight: layout.smallButtonHeight, paddingHorizontal: spacing.md, borderRadius: radius.md },
  primary: { backgroundColor: colors.primary },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  ghost: { backgroundColor: colors.transparent },
  disabled: { opacity: 0.5 },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  iconButton: {
    minWidth: layout.touchTarget - 12,
    minHeight: layout.touchTarget - 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const pressedStyles = StyleSheet.create({
  primary: { backgroundColor: colors.primaryPressed },
  secondary: { backgroundColor: colors.surfaceAlt },
  ghost: { opacity: 0.6 },
});
