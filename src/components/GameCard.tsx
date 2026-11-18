/**
 * GameCard.tsx — Card de jogo com capa, título e nota (média da comunidade
 * por padrão, ou a nota do usuário quando informada).
 *
 * Variantes (todas tiradas do protótipo):
 *  - 'grid'   → Explorar / "Em alta na comunidade": imagem horizontal com o
 *               selo "★ 4,7" no canto, título e "2022 · RPG" embaixo.
 *  - 'poster' → Perfil / "Jogos favoritos" e grades de listas: capa vertical
 *               com o título embaixo.
 *  - 'row'    → "Continue jogando", "Último registro", "Escolher jogo":
 *               capa à esquerda, textos no meio e seta (›) à direita.
 *
 * Regra da nota (`rating`):
 *  - `undefined` (padrão) → média da comunidade (selo na grade/pôster,
 *    "★ 4,6" na legenda da linha). Desligue com `showRating={false}`.
 *  - número → nota específica (ex.: a do usuário): selo na grade/pôster,
 *    estrelas na linha.
 *  - `null` → sem nota.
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

import { colors, layout, radius, spacing, textVariants } from '../theme';
import type { Game } from '../types';
import { formatRating } from '../utils/rating';
import { Feather, ICON_SIZE } from './icons';
import { Card } from './layout';
import { CoverImage } from './media';
import { RatingBadge, StarRating } from './StarRating';

export type GameCardVariant = 'grid' | 'poster' | 'row';

/** Tamanhos de capa da variante 'row' (tokens em theme/spacing.ts). */
const ROW_COVER = layout.rowCover;

export interface GameCardProps {
  game: Game;
  variant?: GameCardVariant;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  /** Nota exibida — ver "Regra da nota" no topo do arquivo. */
  rating?: number | null;
  /** Liga/desliga a nota. Padrão: ligada em 'grid' e 'row', desligada em 'poster'. */
  showRating?: boolean;
  /** Legenda abaixo do título. Padrão: "ano · gênero principal". */
  subtitle?: string;
  /** 'poster': proporção da capa (padrão 2:3; favoritos usam 0,8). */
  aspectRatio?: number;
  /** 'row': tamanho da capa. */
  coverSize?: keyof typeof ROW_COVER;
  /** 'row': elemento à direita no lugar da seta (ou `null` para nenhum). */
  right?: ReactNode;
  /** 'row': conteúdo extra abaixo da legenda (ex.: botão "Atualizar progresso"). */
  children?: ReactNode;
  /** 'row': desenha a borda/fundo de card (padrão `true`). */
  framed?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Padrão: título + legenda + nota (a nota fica escondida dentro do card tocável). */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /**
   * Ações extras para leitores de tela. Um card tocável vira UM elemento
   * acessível, então botões em `children` precisam ser expostos aqui.
   */
  accessibilityActions?: AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
}

/** Trecho falado da nota: ", média 4,7" / ", nota 4,5 de 5" / ''. */
function ratingSpeech(value: number | null | undefined, isAverage: boolean): string {
  if (value == null) return '';
  return isAverage ? `, média ${formatRating(value)}` : `, nota ${formatRating(value)} de 5`;
}

/** "2022 · RPG" — ano e gênero principal. */
export function gameCaption(game: Game): string {
  return [String(game.releaseYear), game.genres[0]].filter(Boolean).join(' · ');
}

export function GameCard(props: GameCardProps) {
  switch (props.variant ?? 'grid') {
    case 'poster':
      return <PosterCard {...props} />;
    case 'row':
      return <RowCard {...props} />;
    default:
      return <GridCard {...props} />;
  }
}

// ---------------------------------------------------------------------------
// Variante 'grid' — Explorar
// ---------------------------------------------------------------------------

function GridCard({
  game,
  onPress,
  onLongPress,
  disabled,
  rating,
  showRating = true,
  subtitle,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: GameCardProps) {
  const badgeValue = rating === undefined ? game.averageRating : rating;
  const caption = subtitle ?? gameCaption(game);
  const badgeText = showRating ? ratingSpeech(badgeValue, rating === undefined) : '';
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${game.title}, ${caption}${badgeText}`}
      accessibilityHint={accessibilityHint}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={({ pressed }) => [styles.grid, pressed && styles.pressed, style]}
    >
      <View>
        <CoverImage
          uri={game.bannerUrl}
          width="100%"
          aspectRatio={layout.gridCardAspectRatio}
          borderRadius={radius.md}
        />
        {showRating && badgeValue != null ? (
          <RatingBadge value={badgeValue} style={styles.badge} />
        ) : null}
      </View>
      <Text style={[textVariants.titleSm, styles.gridTitle]} numberOfLines={1}>
        {game.title}
      </Text>
      <Text style={[textVariants.caption, styles.gridCaption]} numberOfLines={1}>
        {caption}
      </Text>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Variante 'poster' — favoritos, listas, grade de jogos do perfil
// ---------------------------------------------------------------------------

function PosterCard({
  game,
  onPress,
  onLongPress,
  disabled,
  rating,
  showRating = false,
  subtitle,
  aspectRatio = layout.coverAspectRatio,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: GameCardProps) {
  const badgeValue = rating === undefined ? game.averageRating : rating;
  const badgeText = showRating ? ratingSpeech(badgeValue, rating === undefined) : '';
  const defaultLabel = `${game.title}${subtitle ? `, ${subtitle}` : ''}${badgeText}`;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? defaultLabel}
      accessibilityHint={accessibilityHint}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      style={({ pressed }) => [styles.poster, pressed && styles.pressed, style]}
    >
      <View>
        <CoverImage
          uri={game.coverUrl}
          width="100%"
          aspectRatio={aspectRatio}
          borderRadius={radius.md}
        />
        {showRating && badgeValue != null ? (
          <RatingBadge value={badgeValue} style={styles.badge} />
        ) : null}
      </View>
      <Text style={[textVariants.caption, styles.posterTitle]} numberOfLines={1}>
        {game.title}
      </Text>
      {subtitle ? (
        <Text style={textVariants.micro} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Variante 'row' — linha com capa à esquerda
// ---------------------------------------------------------------------------

function RowCard({
  game,
  onPress,
  onLongPress,
  disabled,
  rating,
  showRating = true,
  subtitle,
  coverSize = 'lg',
  right,
  children,
  framed = true,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: GameCardProps) {
  const cover = ROW_COVER[coverSize];
  const compact = coverSize === 'sm';

  // Nota média vai na legenda ("2017 · Team Cherry · ★ 4,6"); nota específica
  // (ex.: a do usuário) vira estrelas abaixo da legenda.
  const showAverage = showRating && rating === undefined;
  const caption = `${subtitle ?? gameCaption(game)}${
    showAverage ? ` · ★ ${formatRating(game.averageRating)}` : ''
  }`;

  // Seta padrão quando o card é tocável; `right={null}` remove.
  const trailing =
    right !== undefined ? (
      right
    ) : onPress ? (
      <Feather name="chevron-right" size={ICON_SIZE.md} color={colors.icon} />
    ) : null;

  const content = (
    <>
      <CoverImage
        uri={game.coverUrl}
        width={cover.width}
        height={cover.height}
        borderRadius={radius.sm}
        iconSize={compact ? 14 : 18}
      />
      <View style={styles.rowText}>
        <Text style={compact ? textVariants.titleSm : textVariants.title} numberOfLines={1}>
          {game.title}
        </Text>
        <Text style={textVariants.caption} numberOfLines={1}>
          {caption}
        </Text>
        {showRating && typeof rating === 'number' ? (
          <StarRating
            value={rating}
            size={compact ? layout.starSm - 1 : layout.starSm}
            style={styles.rowStars}
          />
        ) : null}
        {children}
      </View>
      {trailing}
    </>
  );

  // As estrelas ficam escondidas dentro do card tocável: a nota vai no rótulo.
  const userRatingText =
    showRating && typeof rating === 'number' ? ratingSpeech(rating, false) : '';
  const a11yLabel = accessibilityLabel ?? `${game.title}, ${caption}${userRatingText}`;

  if (framed) {
    return (
      <Card
        onPress={disabled ? undefined : onPress}
        onLongPress={disabled ? undefined : onLongPress}
        accessibilityLabel={a11yLabel}
        accessibilityHint={accessibilityHint}
        accessibilityActions={accessibilityActions}
        onAccessibilityAction={onAccessibilityAction}
        style={[styles.row, disabled && styles.disabled, style]}
      >
        {content}
      </Card>
    );
  }
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityHint={accessibilityHint}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.row,
        styles.rowPlain,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.5,
  },
  badge: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
  },
  // grid
  grid: {
    flex: 1,
  },
  gridTitle: {
    marginTop: spacing.md,
  },
  gridCaption: {
    marginTop: spacing.xxs,
  },
  // poster
  poster: {
    flex: 1,
    gap: spacing.sm,
  },
  posterTitle: {
    color: colors.textPrimary,
  },
  // row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  rowPlain: {
    paddingVertical: spacing.sm,
  },
  rowText: {
    flex: 1,
    gap: spacing.xs,
  },
  rowStars: {
    marginTop: spacing.xxs,
  },
});
