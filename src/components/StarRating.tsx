/**
 * StarRating.tsx — Exibidor E seletor de estrelas (0,5 a 5,0, com meia estrela).
 *
 * Um único componente com dois modos:
 *  - SOMENTE LEITURA (sem `onChange`): ★★★★½ no feed, no perfil, nos cards.
 *  - SELETOR (com `onChange`): "Sua avaliação" do modal Registrar jogo.
 *    Cada estrela tem duas áreas de toque — metade esquerda = meia estrela,
 *    metade direita = estrela cheia. Tocar de novo na nota atual limpa a nota.
 *    Leitores de tela usam os gestos de "ajustar" (aumentar/diminuir 0,5).
 *
 * Também exporta o RatingBadge: o selo "★ 4,7" sobre as capas do Explorar.
 *
 * Visual do protótipo: estrelas brancas de traço fino. O Feather não tem meia
 * estrela, então os ícones vêm do Ionicons (star / star-half / star-outline).
 */
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, layout, radius, spacing, textVariants } from '../theme';
import type { Rating } from '../types';
import { MAX_RATING, MIN_RATING, RATING_STEP, formatRating, ratingToStars } from '../utils/rating';

type StarKind = 'full' | 'half' | 'empty';
const STAR_ICON = { full: 'star', half: 'star-half', empty: 'star-outline' } as const;

/** Converte a nota em 5 ícones: 3,5 → [cheia, cheia, cheia, meia, vazia]. */
function toStarKinds(value: number | null): StarKind[] {
  const { full, half, empty } = ratingToStars(value);
  return [
    ...Array<StarKind>(full).fill('full'),
    ...(half ? (['half'] as StarKind[]) : []),
    ...Array<StarKind>(empty).fill('empty'),
  ];
}

// ===========================================================================
// StarRating
// ===========================================================================

export interface StarRatingProps {
  /** Nota atual (0,5–5) ou `null` = sem nota. */
  value: number | null;
  /** Com `onChange` o componente vira seletor; sem ele, só exibe. */
  onChange?: (value: Rating | null) => void;
  /** Tamanho de cada estrela. Padrão: 14 (exibição) / 24 (seletor). */
  size?: number;
  color?: string;
  /**
   * Mostra a nota em texto à direita ("4,5"). Padrão: `true` no seletor
   * (com o `hint` quando ainda não há nota) e `false` na exibição.
   */
  showValue?: boolean;
  /** Texto do seletor quando ainda não há nota (protótipo: "Toque para avaliar"). */
  hint?: string;
  style?: StyleProp<ViewStyle>;
}

export function StarRating({
  value,
  onChange,
  size,
  color = colors.star,
  showValue,
  hint = 'Toque para avaliar',
  style,
}: StarRatingProps) {
  const interactive = onChange !== undefined;
  const starSize = size ?? (interactive ? 24 : layout.starMd);
  // Espaçamento medido no protótipo: estrelas pequenas e bem separadas
  // (~0,55x o tamanho na exibição; ~0,8x no seletor).
  const gap = Math.round(starSize * (interactive ? 0.8 : 0.55));
  const withValue = showValue ?? interactive;
  const kinds = toStarKinds(value);
  const label = value != null ? `${formatRating(value)} de 5 estrelas` : 'sem nota';

  // ---------------------------------------------------------------------
  // Modo exibição
  // ---------------------------------------------------------------------
  if (!interactive) {
    return (
      <View
        style={[styles.row, { gap }, style]}
        accessible
        accessibilityRole="image"
        accessibilityLabel={value != null ? `Nota ${label}` : 'Sem nota'}
      >
        {kinds.map((kind, i) => (
          <Ionicons key={i} name={STAR_ICON[kind]} size={starSize} color={color} />
        ))}
        {withValue && value != null ? (
          <Text style={[textVariants.caption, styles.valueText]}>{formatRating(value)}</Text>
        ) : null}
      </View>
    );
  }

  // ---------------------------------------------------------------------
  // Modo seletor
  // ---------------------------------------------------------------------
  const select = (next: number) => {
    const rating = next as Rating;
    onChange(value === rating ? null : rating); // tocar na nota atual = limpar
  };

  const step = (direction: 1 | -1) => {
    const current = value ?? 0;
    const next = current + direction * RATING_STEP;
    if (next < MIN_RATING) onChange(null);
    else onChange(Math.min(MAX_RATING, next) as Rating);
  };

  return (
    <View style={[styles.selectorRow, style]}>
      <View
        style={[styles.row, { gap }]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Sua avaliação"
        accessibilityValue={{ text: label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) =>
          step(event.nativeEvent.actionName === 'increment' ? 1 : -1)
        }
      >
        {kinds.map((kind, i) => (
          <View key={i} style={{ width: starSize, height: starSize }}>
            <Ionicons name={STAR_ICON[kind]} size={starSize} color={color} />
            {/* Duas áreas de toque por estrela: meia (esquerda) e cheia (direita). */}
            <View style={[StyleSheet.absoluteFill, styles.halves]}>
              <Pressable
                style={styles.half}
                onPress={() => select(i + 0.5)}
                hitSlop={{ top: 8, bottom: 8 }}
                importantForAccessibility="no"
              />
              <Pressable
                style={styles.half}
                onPress={() => select(i + 1)}
                hitSlop={{ top: 8, bottom: 8 }}
                importantForAccessibility="no"
              />
            </View>
          </View>
        ))}
      </View>
      {withValue ? (
        <Text style={[textVariants.caption, styles.hint]}>
          {value != null ? formatRating(value) : hint}
        </Text>
      ) : null}
    </View>
  );
}

// ===========================================================================
// RatingBadge — "★ 4,7" sobre a capa
// ===========================================================================

export function RatingBadge({ value, style }: { value: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[styles.badge, style]}
      accessible
      accessibilityLabel={`Média ${formatRating(value)} de 5`}
    >
      <Text style={[textVariants.micro, styles.badgeText]}>★ {formatRating(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Protótipo: "Toque para avaliar" logo depois das estrelas (não na borda).
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.xxl,
  },
  halves: {
    flexDirection: 'row',
  },
  half: {
    flex: 1,
  },
  valueText: {
    marginLeft: spacing.xs,
  },
  hint: {
    color: colors.textSecondary,
  },
  badge: {
    backgroundColor: colors.badgeBackground,
    borderRadius: radius.xs,
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: spacing.xxs + 1,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  badgeText: {
    color: colors.textPrimary,
    fontFamily: textVariants.link.fontFamily,
  },
});
