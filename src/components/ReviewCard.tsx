/**
 * ReviewCard.tsx — Card de atividade/resenha (protótipo: "Atividade dos amigos").
 *
 *   ( ) Marina Costa                                   ...
 *       concluiu um jogo no Switch · há 2 h
 *   [capa]  Celeste
 *           2018 · Plataforma
 *           ★ ★ ★ ★ ★
 *   Uma escalada difícil de esquecer. A trilha e a ...
 *   ♡ 24      💬 6 comentários
 *
 * Variantes:
 *  - 'feed'   (Início): mostra o bloco do jogo (capa, título, ano · gênero).
 *  - 'review' (Detalhes do Jogo): o jogo já está na tela, então mostra só
 *    autor, "status · plataforma · tempo", estrelas e texto.
 *
 * O card é autossuficiente: busca autor, jogo e curtidas no GameDexContext
 * e já trata curtir, comentários (em breve) e resenhas com spoiler.
 */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useGameDex } from '../context/GameDexContext';
import { colors, layout, spacing, textVariants } from '../theme';
import {
  GAME_STATUS_ACTIVITY,
  GAME_STATUS_LABELS,
  PLATFORM_SHORT_LABELS,
  type DiaryEntry,
  type GamePlatform,
} from '../types';
import { formatRelativeShort } from '../utils/date';
import { formatRating } from '../utils/rating';
import { IconButton } from './buttons';
import { gameCaption } from './GameCard';
import { Feather } from './icons';
import { Card } from './layout';
import { Avatar, CoverImage } from './media';
import { StarRating } from './StarRating';

export type ReviewCardVariant = 'feed' | 'review';

/** "no PC", "no PS5", "no celular"… para a frase da atividade. */
function onPlatform(platform: GamePlatform): string {
  return platform === 'Mobile' ? 'no celular' : `no ${PLATFORM_SHORT_LABELS[platform]}`;
}

/** "6 comentários", "1 comentário" e, sem comentários, o convite "Comentar". */
function commentsLabel(count: number): string {
  if (count === 0) return 'Comentar';
  return count === 1 ? '1 comentário' : `${count.toLocaleString('pt-BR')} comentários`;
}

export interface ReviewCardProps {
  entry: DiaryEntry;
  variant?: ReviewCardVariant;
  /** Toque no card (variante 'feed') e "Ver jogo" do menu "...". */
  onPressGame?: (gameId: string) => void;
  style?: StyleProp<ViewStyle>;
}

export function ReviewCard({ entry, variant = 'feed', onPressGame, style }: ReviewCardProps) {
  const { currentUser, getGameById, getUserById, isEntryLiked, getEntryLikes, toggleEntryLike } =
    useGameDex();
  // Resenhas com spoiler começam escondidas até o usuário tocar no aviso.
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);

  const game = getGameById(entry.gameId);
  const author = getUserById(entry.userId);
  if (!game) return null; // dado inconsistente: não há o que exibir

  const isFeed = variant === 'feed';
  const isMine = entry.userId === currentUser?.id;
  const authorName = isMine ? 'Você' : (author?.name ?? 'Jogador');
  const liked = isEntryLiked(entry.id);
  const likes = getEntryLikes(entry);
  const hasReview = entry.review.length > 0;
  const hideReview = entry.containsSpoilers && !spoilerRevealed;
  const when = formatRelativeShort(entry.updatedAt);

  // Feed: "concluiu um jogo no Switch · há 2 h" (como no protótipo + plataforma).
  // Resenha: "Concluído · Switch · há 2 h".
  const activity = isFeed
    ? entry.status === 'quero_jogar'
      ? `${GAME_STATUS_ACTIVITY[entry.status]} · ${when}`
      : `${GAME_STATUS_ACTIVITY[entry.status]} ${onPlatform(entry.platform)} · ${when}`
    : `${GAME_STATUS_LABELS[entry.status]} · ${PLATFORM_SHORT_LABELS[entry.platform]} · ${when}`;

  const openGame = onPressGame ? () => onPressGame(game.id) : undefined;

  const handleMore = () =>
    Alert.alert(game.title, undefined, [
      ...(openGame ? [{ text: 'Ver jogo', onPress: openGame }] : []),
      { text: 'Cancelar', style: 'cancel' as const },
    ]);

  // A curtida é otimista no Contexto: o coração muda na hora e só volta
  // (com o aviso abaixo) se o servidor recusar.
  const handleLike = async () => {
    const result = await toggleEntryLike(entry.id);
    if (!result.ok) Alert.alert('Não foi possível curtir', result.error);
  };

  const handleComments = () =>
    Alert.alert('Comentários', 'Em breve você poderá comentar nas atividades.');

  return (
    // O card em si NÃO é tocável: se fosse, viraria um único elemento para
    // leitores de tela e esconderia curtir, comentar, spoiler e "...".
    // Só o bloco do jogo (abaixo) abre os detalhes.
    <Card style={[styles.card, style]}>
      {/* Autor + o que fez + plataforma + quando */}
      <View style={styles.authorRow}>
        <Avatar uri={author?.avatarUrl} size={layout.avatarSm} />
        <View style={styles.flex}>
          <Text style={textVariants.titleSm} numberOfLines={1}>
            {authorName}
          </Text>
          <Text style={textVariants.caption} numberOfLines={1}>
            {activity}
          </Text>
        </View>
        {isFeed ? (
          <IconButton name="more-horizontal" onPress={handleMore} accessibilityLabel="Mais opções" />
        ) : null}
      </View>

      {/* Jogo (só no feed): capa, título, ano · gênero e a nota dada */}
      {isFeed ? (
        <Pressable
          onPress={openGame}
          disabled={!openGame}
          accessibilityRole="button"
          // As estrelas ficam dentro do botão, então a nota vai no rótulo.
          accessibilityLabel={`${game.title}, ${gameCaption(game)}${
            entry.rating != null ? `, nota ${formatRating(entry.rating)} de 5` : ''
          }`}
          accessibilityHint={openGame ? 'Abre os detalhes do jogo' : undefined}
          style={({ pressed }) => [styles.gameRow, pressed && styles.pressed]}
        >
          <CoverImage
            uri={game.coverUrl}
            width={layout.feedCover.width}
            height={layout.feedCover.height}
          />
          <View style={styles.flex}>
            <Text style={textVariants.title} numberOfLines={2}>
              {game.title}
            </Text>
            <Text style={[textVariants.caption, styles.gameCaption]} numberOfLines={1}>
              {gameCaption(game)}
            </Text>
            {entry.rating != null ? (
              <StarRating value={entry.rating} size={layout.starMd} style={styles.feedStars} />
            ) : null}
          </View>
        </Pressable>
      ) : entry.rating != null ? (
        <StarRating value={entry.rating} size={layout.starSm} />
      ) : null}

      {/* Resenha (com proteção contra spoiler) */}
      {hasReview ? (
        hideReview ? (
          <Pressable
            onPress={() => setSpoilerRevealed(true)}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel="Mostrar resenha com spoiler"
            style={({ pressed }) => [styles.spoiler, pressed && styles.pressed]}
          >
            <Feather name="eye-off" size={14} color={colors.textSecondary} />
            <Text style={[textVariants.caption, styles.flex]}>
              Esta resenha contém spoilers. Toque para ver.
            </Text>
          </Pressable>
        ) : (
          <Text style={textVariants.body}>{entry.review}</Text>
        )
      ) : null}

      {/* Interações: curtir e comentar */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={handleLike}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel={liked ? 'Descurtir' : 'Curtir'}
          accessibilityState={{ selected: liked }}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          {/* Feather não tem coração preenchido: o estado "curtido" usa Ionicons. */}
          {liked ? (
            <Ionicons name="heart" size={18} color={colors.icon} />
          ) : (
            <Feather name="heart" size={18} color={colors.icon} />
          )}
          <Text style={textVariants.caption}>{likes.toLocaleString('pt-BR')}</Text>
        </Pressable>

        <Pressable
          onPress={handleComments}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel="Comentários"
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Feather name="message-circle" size={18} color={colors.icon} />
          <Text style={textVariants.caption}>{commentsLabel(entry.commentsCount)}</Text>
        </Pressable>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
  },
  gameCaption: {
    marginTop: spacing.xs,
  },
  feedStars: {
    marginTop: spacing.md,
  },
  spoiler: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxl,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
});
