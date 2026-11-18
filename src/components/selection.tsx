/**
 * Controles de SELEÇÃO do protótipo:
 *  - SegmentedControl "contained": abas dentro de um trilho escuro
 *    (Login: "Entrar | Criar Conta").
 *  - SegmentedControl "separate": botões separados lado a lado
 *    ("Seguindo | Para você", "Minhas listas | Salvas", "Diário | Jogos | Resenhas").
 *  - Chip: filtros de gênero do Explorar ("Todos", "RPG", "Indie"...).
 *  - Checkbox: "Compartilhar no feed".
 */
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout, radius, spacing, textVariants } from '../theme';
import { Feather } from './icons';

// ---------------------------------------------------------------------------
// SegmentedControl
// ---------------------------------------------------------------------------

export interface SegmentOption<K extends string> {
  key: K;
  label: string;
}

export function SegmentedControl<K extends string>({
  options,
  value,
  onChange,
  variant = 'separate',
  style,
}: {
  options: readonly SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  variant?: 'contained' | 'separate';
  style?: StyleProp<ViewStyle>;
}) {
  const contained = variant === 'contained';
  return (
    <View
      accessibilityRole="tablist"
      style={[contained ? styles.track : styles.row, style]}
    >
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[
              styles.segment,
              contained ? styles.segmentContained : styles.segmentSeparate,
              selected && styles.segmentSelected,
            ]}
          >
            <Text
              style={[
                contained ? textVariants.button : textVariants.buttonSm,
                // Protótipo: só o selecionado é escuro/semibold; os demais
                // ficam cinza e em peso médio.
                { color: selected ? colors.onPrimary : colors.textSecondary },
                !contained && selected && { fontFamily: textVariants.button.fontFamily },
                contained && !selected && { fontFamily: textVariants.buttonSm.fontFamily },
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Chip + ChipRow
// ---------------------------------------------------------------------------

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text
        style={[
          textVariants.buttonSm,
          { color: selected ? colors.onPrimary : colors.textPrimary },
          selected && { fontFamily: textVariants.button.fontFamily },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Fileira horizontal rolável de chips (sangra até a borda da tela). */
export function ChipRow<K extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: readonly SegmentOption<K>[];
  value: K;
  onChange: (key: K) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
      style={[styles.chipRowBleed, style]}
    >
      {options.map((o) => (
        <Chip key={o.key} label={o.label} selected={o.key === value} onPress={() => onChange(o.key)} />
      ))}
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Checkbox
// ---------------------------------------------------------------------------

export function Checkbox({
  label,
  checked,
  onChange,
  style,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      hitSlop={spacing.sm}
      style={[styles.checkboxRow, style]}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked ? <Feather name="check" size={14} color={colors.onPrimary} /> : null}
      </View>
      <Text style={textVariants.body}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Variante "contained" (Login)
  track: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentContained: {
    minHeight: layout.controlHeight - 8,
    borderRadius: radius.lg,
  },
  // Variante "separate" (Início, Listas, Perfil)
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  segmentSeparate: {
    minHeight: layout.segmentHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  segmentSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chip: {
    minHeight: layout.segmentHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipRowBleed: {
    marginHorizontal: -layout.screenPadding,
    flexGrow: 0,
  },
  chipRow: {
    gap: spacing.sm,
    paddingHorizontal: layout.screenPadding,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: radius.xs,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
});
