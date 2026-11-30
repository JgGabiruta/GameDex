/**
 * GameDetailsScreen — Detalhes de um jogo.
 *
 * Não há frame dedicado no Figma: a tela segue o mesmo sistema visual das
 * demais (monocromático, cards cinza-escuro com borda sutil, botão primário
 * claro, estrelas brancas de traço fino) e reaproveita os componentes
 * compartilhados: <StarRating>, <GameCard>, <ReviewCard> e <Header>.
 *
 * Estrutura (de cima para baixo):
 *  1. Banner do jogo de ponta a ponta, com "voltar" e "Quero jogar" sobrepostos.
 *  2. Título, ano · estúdio, gêneros e nota média da comunidade.
 *  3. Ações: "Registrar jogo" / "Editar registro" e "+ Lista" (BottomSheet).
 *  4. "Seu registro" (se o usuário já tiver registrado o jogo) — mesmo card
 *     do "Último registro" do Perfil.
 *  5. Sinopse, Plataformas e Ficha técnica.
 *  6. Resenhas da comunidade (o ReviewCard já trata spoiler e curtidas).
 */
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BottomSheet,
  Button,
  CoverImage,
  EmptyState,
  Feather,
  GameCard,
  Header,
  ICON_SIZE,
  ReviewCard,
  ScreenContainer,
  SectionHeader,
  StarRating,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { RootStackScreenProps } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import { GAME_STATUS_LABELS, PLATFORM_SHORT_LABELS } from '../types';
import { formatRating } from '../utils/rating';

/** Proporção dos banners horizontais da Steam (460 x 215). */
const BANNER_ASPECT_RATIO = 460 / 215;
/** Botões redondos sobre o banner. */
const HERO_BUTTON_SIZE = 36;
/** Tempo para o BottomSheet (Modal) terminar de fechar antes de abrir outra tela. */
const SHEET_CLOSE_DELAY_MS = 300;

export default function GameDetailsScreen({ route, navigation }: RootStackScreenProps<'GameDetails'>) {
  const { gameId } = route.params;
  const insets = useSafeAreaInsets();
  const {
    getGameById,
    getMyEntryForGame,
    getEntriesForGame,
    isInWishlist,
    toggleWishlist,
    myLists,
    addGameToList,
    removeGameFromList,
  } = useGameDex();

  // Estado local: BottomSheet "Adicionar à lista" aberto/fechado.
  const [listSheetOpen, setListSheetOpen] = useState(false);
  // Chamadas à API em andamento: desabilitam o botão que as disparou
  // (evita duplo toque enquanto o servidor responde).
  const [wishlistPending, setWishlistPending] = useState(false);
  const [pendingListId, setPendingListId] = useState<string | null>(null);

  // Só entram na seção as atividades que têm texto de resenha.
  const reviews = useMemo(
    () => getEntriesForGame(gameId).filter((entry) => entry.review.length > 0),
    [getEntriesForGame, gameId],
  );

  const game = getGameById(gameId);

  // Jogo inexistente (id inválido ou removido): tela simples com "voltar".
  // (Todos os hooks já foram chamados acima, então o retorno antecipado é seguro.)
  if (!game) {
    return (
      <ScreenContainer edges={['top', 'bottom']}>
        <View style={styles.notFound}>
          <Header variant="stack" onBack={() => navigation.goBack()} />
          <EmptyState message="Jogo não encontrado." />
        </View>
      </ScreenContainer>
    );
  }

  const myEntry = getMyEntryForGame(game.id);
  const inWishlist = isInWishlist(game.id);
  const ratingsCountLabel = `${game.ratingsCount.toLocaleString('pt-BR')} ${
    game.ratingsCount === 1 ? 'avaliação' : 'avaliações'
  }`;

  // ---- Ações ----

  const openLog = () => navigation.navigate('LogGame', { gameId: game.id });

  const handleToggleWishlist = async () => {
    if (wishlistPending) return;
    setWishlistPending(true);
    const result = await toggleWishlist(game.id);
    setWishlistPending(false);
    if (!result.ok) Alert.alert('Ops', result.error);
  };

  /** Toque numa lista do sheet: adiciona o jogo (ou remove, se já estiver nela). */
  const handleToggleInList = async (listId: string, contains: boolean) => {
    if (pendingListId) return; // uma lista por vez
    setPendingListId(listId);
    const result = await (contains
      ? removeGameFromList(listId, game.id)
      : addGameToList(listId, game.id));
    setPendingListId(null);
    if (!result.ok) Alert.alert('Ops', result.error);
  };

  const handleNewList = () => {
    setListSheetOpen(false);
    // Espera o Modal do sheet fechar; abrir um modal nativo por cima de um
    // Modal que ainda está saindo falha no iOS.
    // A lista nova já nasce com este jogo (ListForm volta para cá ao salvar).
    setTimeout(() => navigation.navigate('ListForm', { addGameId: game.id }), SHEET_CLOSE_DELAY_MS);
  };

  // ---- Textos derivados ----

  // "Concluído · PC · 18 h jogadas" — legenda do card "Seu registro".
  const myEntryCaption = myEntry
    ? [
        GAME_STATUS_LABELS[myEntry.status],
        PLATFORM_SHORT_LABELS[myEntry.platform],
        myEntry.hoursPlayed != null
          ? `${myEntry.hoursPlayed.toLocaleString('pt-BR')} h jogadas`
          : null,
      ]
        .filter((part): part is string => part !== null)
        .join(' · ')
    : '';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}
      showsVerticalScrollIndicator={false}
    >
      {/* ---------- 1. Banner + botões sobrepostos (sem Header: imagem de ponta a ponta) ---------- */}
      <View>
        <CoverImage
          uri={game.bannerUrl}
          width="100%"
          aspectRatio={BANNER_ASPECT_RATIO}
          borderRadius={0}
          iconSize={28}
          style={styles.banner}
          accessibilityLabel={`Imagem de ${game.title}`}
        />
        <View style={[styles.heroActions, { top: insets.top + spacing.sm }]}>
          <HeroButton onPress={() => navigation.goBack()} accessibilityLabel="Voltar">
            <Feather name="arrow-left" size={ICON_SIZE.md} color={colors.icon} />
          </HeroButton>
          <HeroButton
            onPress={handleToggleWishlist}
            disabled={wishlistPending}
            accessibilityLabel={inWishlist ? 'Remover de Quero jogar' : 'Adicionar a Quero jogar'}
          >
            {/* Feather não tem marcador preenchido: o estado "salvo" usa Ionicons. */}
            <Ionicons
              name={inWishlist ? 'bookmark' : 'bookmark-outline'}
              size={ICON_SIZE.sm + 2}
              color={colors.icon}
            />
          </HeroButton>
        </View>
      </View>

      <View style={styles.content}>
        {/* ---------- 2. Cabeçalho do jogo ---------- */}
        <View style={styles.titleBlock}>
          <Text style={textVariants.display} accessibilityRole="header">
            {game.title}
          </Text>
          <Text style={textVariants.caption}>
            {game.releaseYear} · {game.developer}
          </Text>

          {game.genres.length > 0 ? (
            <View style={styles.tagRow}>
              {game.genres.map((genre) => (
                <GenreTag key={genre} label={genre} />
              ))}
            </View>
          ) : null}

          {/* Média da comunidade: estrelas (o StarRating arredonda a 0,5) + valor exato. */}
          <View style={styles.ratingRow}>
            <StarRating value={game.averageRating} size={layout.starMd} />
            <Text style={textVariants.caption}>
              {formatRating(game.averageRating)} · {ratingsCountLabel}
            </Text>
          </View>
        </View>

        {/* ---------- 3. Ações (botão claro principal + botão escuro com borda) ---------- */}
        <View style={styles.actionsRow}>
          <Button
            title={myEntry ? 'Editar registro' : 'Registrar jogo'}
            onPress={openLog}
            style={styles.primaryAction}
          />
          <Button
            title="Lista"
            icon="plus"
            variant="secondary"
            onPress={() => setListSheetOpen(true)}
            accessibilityLabel="Adicionar à lista"
          />
        </View>

        {/* ---------- 4. Seu registro (mesmo card do "Último registro" do Perfil) ---------- */}
        {myEntry ? (
          <View style={styles.section}>
            <SectionHeader title="Seu registro" />
            {/* rating = nota do usuário (null = sem nota, nem estrelas nem média). */}
            <GameCard
              game={game}
              variant="row"
              coverSize="md"
              subtitle={myEntryCaption}
              rating={myEntry.rating}
              onPress={openLog}
              accessibilityHint="Editar seu registro"
            />
          </View>
        ) : null}

        {/* ---------- 5. Sinopse / Plataformas / Ficha técnica ---------- */}
        <View style={styles.section}>
          <SectionHeader title="Sinopse" />
          <Text style={textVariants.body}>{game.synopsis}</Text>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Plataformas" />
          <Text style={textVariants.caption}>{game.platforms.join(' · ')}</Text>
        </View>

        <View style={styles.section}>
          <SectionHeader title="Ficha técnica" />
          <View style={styles.factList}>
            <FactRow label="Desenvolvedora" value={game.developer} />
            <FactRow label="Publicadora" value={game.publisher} />
            <FactRow label="Lançamento" value={String(game.releaseYear)} />
          </View>
        </View>

        {/* ---------- 6. Resenhas da comunidade ---------- */}
        <View style={styles.section}>
          <SectionHeader title="Resenhas da comunidade" />
          {reviews.length === 0 ? (
            <EmptyState message="Ainda não há resenhas para este jogo." />
          ) : (
            // Poucas resenhas por jogo: um map simples basta (sem FlatList aninhada no ScrollView).
            // Variante 'review': o jogo já está na tela, então o card mostra só autor,
            // "status · plataforma · tempo", estrelas, texto (com spoiler) e curtidas.
            <View style={styles.reviewList}>
              {reviews.map((entry) => (
                <ReviewCard key={entry.id} entry={entry} variant="review" />
              ))}
            </View>
          )}
        </View>
      </View>

      {/* ---------- BottomSheet "Adicionar à lista" ---------- */}
      <BottomSheet
        visible={listSheetOpen}
        onClose={() => setListSheetOpen(false)}
        title="Adicionar à lista"
      >
        <ScrollView style={styles.sheetList} bounces={false}>
          {myLists.length === 0 ? (
            <Text style={[textVariants.caption, styles.sheetEmpty]}>
              Você ainda não tem listas personalizadas.
            </Text>
          ) : (
            myLists.map((list) => {
              const contains = list.gameIds.includes(game.id);
              const isPending = pendingListId === list.id;
              return (
                <Pressable
                  key={list.id}
                  onPress={() => handleToggleInList(list.id, contains)}
                  disabled={pendingListId !== null}
                  accessibilityRole="button"
                  accessibilityState={{ selected: contains, busy: isPending }}
                  accessibilityLabel={list.title}
                  style={({ pressed }) => [
                    styles.sheetRow,
                    pressed && styles.sheetRowPressed,
                    isPending && styles.pressed,
                  ]}
                >
                  <Feather
                    name={list.isPublic ? 'globe' : 'lock'}
                    size={ICON_SIZE.sm}
                    color={colors.textSecondary}
                  />
                  <View style={styles.sheetRowText}>
                    <Text style={textVariants.body} numberOfLines={1}>
                      {list.title}
                    </Text>
                    <Text style={textVariants.micro}>
                      {list.gameIds.length} {list.gameIds.length === 1 ? 'jogo' : 'jogos'}
                    </Text>
                  </View>
                  {contains ? (
                    <Feather name="check" size={ICON_SIZE.md} color={colors.textPrimary} />
                  ) : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>

        <Pressable
          onPress={handleNewList}
          accessibilityRole="button"
          style={({ pressed }) => [styles.sheetRow, styles.sheetNewRow, pressed && styles.sheetRowPressed]}
        >
          <Feather name="plus" size={ICON_SIZE.md} color={colors.textPrimary} />
          <Text style={[textVariants.body, styles.sheetRowText]}>Nova lista</Text>
        </Pressable>
      </BottomSheet>
    </ScrollView>
  );
}

// ===========================================================================
// Componentes locais (sem equivalente compartilhado)
// ===========================================================================

/** Botão redondo translúcido sobre o banner (mesmo fundo do selo "★ 4,7"). */
function HeroButton({
  onPress,
  accessibilityLabel,
  disabled = false,
  children,
}: {
  onPress: () => void;
  accessibilityLabel: string;
  /** Enquanto a ação anterior não volta do servidor. */
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={spacing.xs}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy: disabled }}
      style={({ pressed }) => [styles.heroButton, (pressed || disabled) && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

/** Etiqueta de gênero: visual do Chip do Explorar, porém menor e sem toque. */
function GenreTag({ label }: { label: string }) {
  return (
    <View style={styles.tag}>
      <Text style={[textVariants.micro, styles.tagText]}>{label}</Text>
    </View>
  );
}

/** Linha da ficha técnica: rótulo apagado + valor em destaque. */
function FactRow({ label, value }: { label: string; value: string }) {
  return (
    <Text style={textVariants.caption}>
      {label}: <Text style={styles.factValue}>{value}</Text>
    </Text>
  );
}

// ===========================================================================
// Estilos
// ===========================================================================

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  pressed: {
    opacity: 0.6,
  },

  // Tela "Jogo não encontrado" (o Header não tem padding lateral próprio)
  notFound: {
    paddingHorizontal: layout.screenPadding,
  },

  // Banner
  banner: {
    borderWidth: 0,
  },
  heroActions: {
    position: 'absolute',
    left: layout.screenPadding,
    right: layout.screenPadding,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroButton: {
    width: HERO_BUTTON_SIZE,
    height: HERO_BUTTON_SIZE,
    borderRadius: radius.pill,
    backgroundColor: colors.badgeBackground,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },

  content: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
  },

  // Cabeçalho do jogo
  titleBlock: {
    gap: spacing.sm,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginTop: spacing.xs,
  },
  tag: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  tagText: {
    color: colors.textPrimary,
    fontFamily: textVariants.link.fontFamily,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },

  // Ações
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  primaryAction: {
    flex: 1,
  },

  // Seções
  section: {
    marginTop: spacing.xxl,
  },

  // Ficha técnica
  factList: {
    gap: spacing.sm,
  },
  factValue: {
    color: colors.textPrimary,
  },

  // Resenhas
  reviewList: {
    gap: spacing.md,
  },

  // BottomSheet "Adicionar à lista"
  sheetList: {
    flexGrow: 0,
  },
  sheetEmpty: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  sheetRow: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
  },
  sheetRowPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  sheetRowText: {
    flex: 1,
  },
  sheetNewRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    borderRadius: 0,
  },
});
