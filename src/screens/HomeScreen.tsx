/**
 * HomeScreen — aba "Início" do GameDex (frame "GameDex · Início" do Figma).
 *
 * Estrutura (de cima para baixo, tudo dentro de UMA FlatList para rolar junto):
 *  1. <Header> "GameDex" + "Seu próximo jogo começa aqui." + sino.
 *  2. Segmentos "Seguindo" / "Para você" — trocam a fonte do feed.
 *  3. "Continue jogando": o jogo mais recente com status Jogando (<GameCard row>).
 *  4. Feed de atividades ("Atividade dos amigos" / "Em alta na comunidade"),
 *     um <ReviewCard variant="feed"> por atividade.
 *  5. Rodapé com a mensagem de fim do feed (ou de feed vazio).
 *
 * Puxar a lista para baixo recarrega os dados da API (`refresh` do Contexto).
 */
import { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View, type ListRenderItem } from 'react-native';

import {
  Button,
  EmptyState,
  GameCard,
  Header,
  ReviewCard,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  type SegmentOption,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { MainTabScreenProps } from '../routes/types';
import { colors, layout, spacing } from '../theme';
import { PLATFORM_SHORT_LABELS, type DiaryEntry } from '../types';

// ---------------------------------------------------------------------------
// Constantes e helpers
// ---------------------------------------------------------------------------

type FeedTab = 'following' | 'forYou';

const FEED_TABS: readonly SegmentOption<FeedTab>[] = [
  { key: 'following', label: 'Seguindo' },
  { key: 'forYou', label: 'Para você' },
];

/** Textos que mudam conforme a aba selecionada. */
const FEED_COPY: Record<FeedTab, { title: string; end: string; empty: string }> = {
  following: {
    title: 'Atividade dos amigos',
    end: 'Você está em dia com seus amigos.',
    empty: 'Siga outros jogadores para ver a atividade deles.',
  },
  forYou: {
    title: 'Em alta na comunidade',
    end: 'Você viu tudo por aqui.',
    empty: 'Nada novo na comunidade por enquanto.',
  },
};

/** 18 → "18"; 12.5 → "12,5" (vírgula decimal do pt-BR, sem depender do Intl). */
function formatHours(hours: number): string {
  return Number.isInteger(hours) ? String(hours) : hours.toFixed(1).replace('.', ',');
}

/** Espaço vertical entre os cards do feed. */
function CardSeparator() {
  return <View style={styles.separator} />;
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------

export default function HomeScreen({ navigation }: MainTabScreenProps<'Home'>) {
  const { continuePlaying, followingFeed, forYouFeed, getGameById, refresh } = useGameDex();
  const [tab, setTab] = useState<FeedTab>('following');
  const [refreshing, setRefreshing] = useState(false);

  // Puxar para atualizar: recarrega da API o feed (e o resto da sessão).
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    const result = await refresh();
    setRefreshing(false);
    if (!result.ok) Alert.alert('Não foi possível atualizar', result.error);
  }, [refresh]);

  const feed = tab === 'following' ? followingFeed : forYouFeed;
  const copy = FEED_COPY[tab];

  // "Continue jogando" mostra só o registro mais recente com status Jogando.
  const current = continuePlaying[0];
  const currentGame = current ? getGameById(current.gameId) : undefined;

  const openGame = useCallback(
    (gameId: string) => navigation.navigate('GameDetails', { gameId }),
    [navigation],
  );

  // renderItem estável: evita recriar todos os cards a cada render da tela.
  // O ReviewCard busca autor/jogo/curtidas no contexto e trata curtir/spoiler.
  const renderItem = useCallback<ListRenderItem<DiaryEntry>>(
    ({ item }) => <ReviewCard entry={item} variant="feed" onPressGame={openGame} />,
    [openGame],
  );

  const header = (
    <View>
      <Header
        variant="screen"
        title="GameDex"
        subtitle="Seu próximo jogo começa aqui."
        actions={[
          {
            icon: 'bell',
            accessibilityLabel: 'Notificações',
            onPress: () => Alert.alert('Notificações', 'Você não tem notificações novas.'),
          },
        ]}
      />

      {/* Segmento ativo claro (preenchido), inativo escuro com contorno — como no print. */}
      <SegmentedControl options={FEED_TABS} value={tab} onChange={setTab} style={styles.segments} />

      {current && currentGame ? (
        <View style={styles.section}>
          <SectionHeader
            title="Continue jogando"
            actionLabel="Ver todos"
            onAction={() => navigation.navigate('Profile')}
          />
          {/* Capa grande + "PC · 18 h jogadas" + botão; o card inteiro abre os
              detalhes e o botão interno captura o próprio toque. */}
          <GameCard
            game={currentGame}
            variant="row"
            coverSize="lg"
            rating={null}
            subtitle={`${PLATFORM_SHORT_LABELS[current.platform]}${
              current.hoursPlayed != null ? ` · ${formatHours(current.hoursPlayed)} h jogadas` : ''
            }`}
            onPress={() => openGame(currentGame.id)}
            accessibilityHint="Abre os detalhes do jogo"
            // O card tocável esconde o botão interno dos leitores de tela;
            // por isso "Atualizar progresso" também é exposto como ação.
            accessibilityActions={[{ name: 'progress', label: 'Atualizar progresso' }]}
            onAccessibilityAction={(event) => {
              if (event.nativeEvent.actionName === 'progress') {
                navigation.navigate('LogGame', { gameId: currentGame.id });
              }
            }}
          >
            <Button
              title="Atualizar progresso"
              variant="secondary"
              size="sm"
              onPress={() => navigation.navigate('LogGame', { gameId: currentGame.id })}
              style={styles.progressButton}
            />
          </GameCard>
        </View>
      ) : null}

      <SectionHeader title={copy.title} />
    </View>
  );

  return (
    <ScreenContainer>
      <FlatList
        data={feed}
        keyExtractor={(entry) => entry.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={<EmptyState message={feed.length > 0 ? copy.end : copy.empty} />}
        ItemSeparatorComponent={CardSeparator}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.textSecondary}
            colors={[colors.onPrimary]}
            progressBackgroundColor={colors.primary}
          />
        }
      />
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  segments: {
    marginBottom: spacing.xxl,
  },
  section: {
    marginBottom: spacing.xxl,
  },
  // O GameCard já separa as linhas com `gap: xs`; somado dá ~8pt até o botão.
  // Protótipo: botão de largura fixa (~176pt), com folga antes da seta.
  progressButton: {
    alignSelf: 'flex-start',
    minWidth: 176,
    marginTop: spacing.xs,
  },
  separator: {
    height: spacing.md,
  },
});
