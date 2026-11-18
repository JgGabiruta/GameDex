/**
 * Campos de FORMULÁRIO do protótipo (rótulo acima, caixa escura com borda):
 *  - TextField: "E-mail ou Nome de Usuário", "Senha" (com olho), "Resenha"
 *    (multilinha com contador "0 / 2.000").
 *  - SelectField: "Status do jogo" (✓ Concluído ˅) — abre um BottomSheet.
 *  - DateField: "Data da conclusão" (13 / 11 / 2026 + ícone de calendário).
 *  - BottomSheet: folha simples que sobe do rodapé (usada pelos campos acima).
 */
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { forwardRef, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, layout, radius, spacing, textVariants } from '../theme';
import { formatDateField } from '../utils/date';
import { Button } from './buttons';
import { Feather, ICON_SIZE, type FeatherName } from './icons';

// ---------------------------------------------------------------------------
// FieldLabel — rótulo do campo + texto opcional à direita ("Opcional")
// ---------------------------------------------------------------------------

export function FieldLabel({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <View style={styles.labelRow}>
      <Text style={textVariants.label}>{label}</Text>
      {typeof right === 'string' ? <Text style={textVariants.micro}>{right}</Text> : right}
    </View>
  );
}

// ---------------------------------------------------------------------------
// TextField
// ---------------------------------------------------------------------------

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  /** Texto/elemento à direita do rótulo ("Opcional"). */
  labelRight?: ReactNode;
  /** Ícone Feather à esquerda dentro da caixa (lupa da busca). */
  leftIcon?: FeatherName;
  /** Elemento à direita dentro da caixa (ex.: botão do olho). */
  rightElement?: ReactNode;
  /** Campo de senha com o botão de olho (mostrar/ocultar). */
  password?: boolean;
  /** Mostra "N / max" no canto inferior direito (requer `maxLength`). */
  showCounter?: boolean;
  error?: string;
  containerStyle?: StyleProp<ViewStyle>;
}

export const TextField = forwardRef<TextInputInstance, TextFieldProps>(function TextField(
  {
    label,
    labelRight,
    leftIcon,
    rightElement,
    password = false,
    showCounter = false,
    error,
    containerStyle,
    multiline,
    maxLength,
    value,
    onFocus,
    onBlur,
    ...inputProps
  },
  ref,
) {
  const [hidden, setHidden] = useState(true);
  const [focused, setFocused] = useState(false);

  return (
    <View style={containerStyle}>
      {label ? <FieldLabel label={label} right={labelRight} /> : null}
      <View
        style={[
          styles.box,
          multiline && styles.boxMultiline,
          focused && styles.boxFocused,
          !!error && styles.boxError,
        ]}
      >
        {leftIcon ? <Feather name={leftIcon} size={ICON_SIZE.md} color={colors.textPrimary} /> : null}
        <TextInput
          // Props livres primeiro; as abaixo têm prioridade (estilo e foco do protótipo).
          {...inputProps}
          ref={ref}
          value={value}
          multiline={multiline}
          maxLength={maxLength}
          secureTextEntry={password ? hidden : inputProps.secureTextEntry}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.textPrimary}
          cursorColor={colors.textPrimary}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.inputMultiline]}
        />
        {password ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={spacing.md}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Mostrar senha' : 'Ocultar senha'}
          >
            <Feather name={hidden ? 'eye' : 'eye-off'} size={ICON_SIZE.md} color={colors.textPrimary} />
          </Pressable>
        ) : (
          rightElement
        )}
        {showCounter && maxLength ? (
          <Text style={[textVariants.micro, styles.counter]}>
            {(value?.length ?? 0).toLocaleString('pt-BR')} / {maxLength.toLocaleString('pt-BR')}
          </Text>
        ) : null}
      </View>
      {error ? <Text style={[textVariants.caption, styles.error]}>{error}</Text> : null}
    </View>
  );
});

// ---------------------------------------------------------------------------
// BottomSheet
// ---------------------------------------------------------------------------

export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* Sobe a folha junto com o teclado (campos de texto dentro do sheet). */}
      <KeyboardAvoidingView style={styles.sheetRoot} behavior="padding">
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fechar" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.grabber} />
          {title ? <Text style={[textVariants.title, styles.sheetTitle]}>{title}</Text> : null}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// SelectField
// ---------------------------------------------------------------------------

export interface SelectOption<V extends string> {
  value: V;
  label: string;
  icon?: FeatherName;
}

export function SelectField<V extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Selecione',
  sheetTitle,
  containerStyle,
}: {
  label?: string;
  value: V | null;
  options: readonly SelectOption<V>[];
  onChange: (value: V) => void;
  placeholder?: string;
  sheetTitle?: string;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={containerStyle}>
      {label ? <FieldLabel label={label} /> : null}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Selecionar'}: ${selected?.label ?? placeholder}`}
        style={({ pressed }) => [styles.box, pressed && styles.boxFocused]}
      >
        {selected?.icon ? (
          <Feather name={selected.icon} size={ICON_SIZE.md} color={colors.textPrimary} />
        ) : null}
        <Text
          style={[textVariants.body, styles.selectText, !selected && { color: colors.textMuted }]}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Feather name="chevron-down" size={ICON_SIZE.md} color={colors.textPrimary} />
      </Pressable>

      <BottomSheet visible={open} onClose={() => setOpen(false)} title={sheetTitle ?? label}>
        <ScrollView style={styles.optionList} bounces={false}>
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={option.value}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceAlt }]}
              >
                {option.icon ? (
                  <Feather name={option.icon} size={ICON_SIZE.md} color={colors.textSecondary} />
                ) : null}
                <Text style={[textVariants.body, styles.selectText]}>{option.label}</Text>
                {isSelected ? <Feather name="check" size={ICON_SIZE.md} color={colors.textPrimary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

// ---------------------------------------------------------------------------
// DateField
// ---------------------------------------------------------------------------

export function DateField({
  label,
  value,
  onChange,
  maximumDate = new Date(),
  placeholder = 'DD / MM / AAAA',
  containerStyle,
}: {
  label?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  maximumDate?: Date;
  placeholder?: string;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const [iosOpen, setIosOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(value ?? new Date());

  const open = () => {
    if (Platform.OS === 'android') {
      // Android: diálogo nativo imperativo.
      DateTimePickerAndroid.open({
        value: value ?? new Date(),
        mode: 'date',
        maximumDate,
        onChange: (event, date) => {
          if (event.type === 'set' && date) onChange(date);
        },
      });
    } else {
      // iOS: calendário dentro de um BottomSheet com botão "Confirmar".
      setDraft(value ?? new Date());
      setIosOpen(true);
    }
  };

  return (
    <View style={containerStyle}>
      {label ? <FieldLabel label={label} /> : null}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label ?? 'Data'}: ${value ? formatDateField(value) : 'não informada'}`}
        style={({ pressed }) => [styles.box, pressed && styles.boxFocused]}
      >
        <Text style={[textVariants.body, styles.selectText, !value && { color: colors.textMuted }]}>
          {value ? formatDateField(value) : placeholder}
        </Text>
        <Feather name="calendar" size={ICON_SIZE.md} color={colors.textPrimary} />
      </Pressable>

      {Platform.OS === 'ios' ? (
        <BottomSheet visible={iosOpen} onClose={() => setIosOpen(false)} title={label}>
          <DateTimePicker
            value={draft}
            mode="date"
            display="inline"
            maximumDate={maximumDate}
            themeVariant="dark"
            accentColor={colors.textPrimary}
            locale="pt-BR"
            onChange={(_, date) => date && setDraft(date)}
          />
          <Button
            title="Confirmar"
            onPress={() => {
              onChange(draft);
              setIosOpen(false);
            }}
          />
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  box: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  boxMultiline: {
    minHeight: 96,
    alignItems: 'flex-start',
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl, // espaço para o contador
  },
  boxFocused: {
    borderColor: colors.textSecondary,
  },
  boxError: {
    borderColor: colors.danger,
  },
  input: {
    flex: 1,
    ...textVariants.body,
    paddingVertical: spacing.md,
  },
  inputMultiline: {
    paddingVertical: 0,
    textAlignVertical: 'top',
    minHeight: 60,
  },
  counter: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.sm,
  },
  error: {
    color: colors.danger,
    marginTop: spacing.xs,
  },
  selectText: {
    flex: 1,
  },
  sheetRoot: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    backgroundColor: colors.backdrop,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl + 4,
    borderTopRightRadius: radius.xl + 4,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.md,
    maxHeight: '80%',
  },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.xs,
  },
  sheetTitle: {
    marginBottom: spacing.xs,
  },
  optionList: {
    flexGrow: 0,
  },
  option: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
});
