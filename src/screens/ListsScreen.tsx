/**
 * ListsScreen (aba "Listas") — segue o frame "GameDex · Listas" do Figma.
 *
 * Estrutura:
 *  - Cabeçalho "Listas" + subtítulo + botão "+" (cria lista).
 *  - Segmentos "Minhas listas" | "Salvas".
 *  - Minhas listas: botão "+ Criar nova lista" e a seção "Suas coleções"
 *    (a primeira é sempre a lista virtual "Quero jogar", privada).
 *  - Salvas: listas de outras pessoas que o usuário salvou.
 *
 * Cada lista é um card com miniaturas das capas, ícone de privacidade
 * (cadeado = privada, globo = pública), título e metadados.
 */
import { useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  CoverStack,
  EmptyState,
  Feather,
  Header,
  ICON_SIZE,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  type SegmentOption,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { MainTabScreenProps } from '../routes/types';
import { colors, layout, spacing, textVariants } from '../theme';
import type { GameList } from '../types';
import { formatRelativeDays } from '../utils/date';

type ListsTab = 'mine' | 'saved';

const TABS: readonly SegmentOption<ListsTab>[] = [
  { key: 'mine', label: 'Minhas listas' },
  { key: 'saved', label: 'Salvas' },
];

/** Singular/plural simples: 1 jogo, 2 jogos. */
function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

// ---------------------------------------------------------------------------
// Card de lista (local: só esta tela usa este formato)
// ---------------------------------------------------------------------------

function ListCard({
  list,
  coverUris,
  caption,
  onPress,
}: {
  list: GameList;
  /** Capas dos primeiros jogos (o CoverStack completa com placeholders). */
  coverUris: string[];
  /** Linha de metadados abaixo do título. */
  caption: string;
  onPress: () => void;
}) {
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${list.title}, ${list.isPublic ? 'pública' : 'privada'}, ${caption}`}
    >
      {/* Linha de cima: miniaturas à esquerda, privacidade à direita. */}
      <View style={styles.cardTop}>
        <CoverStack uris={coverUris} />
        <Feather
          name={list.isPublic ? 'globe' : 'lock'}
          size={ICON_SIZE.sm}
          color={colors.icon}
        />
      </View>

      {/* Título + metadados, com a seta centralizada verticalmente. */}
      <View style={styles.cardBottom}>
        <View style={styles.cardText}>
          <Text style={textVariants.titleSm} numberOfLines={1}>
            {list.title}
          </Text>
          <Text style={[textVariants.caption, styles.cardCaption]} numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <Feather name="chevron-right" size={ICON_SIZE.md} color={colors.icon} />
      </View>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------

export default function ListsScreen({ navigation }: MainTabScreenProps<'Lists'>) {
  const { myCollections, savedLists, getListGames, getUserById } = useGameDex();
  const [tab, setTab] = useState<ListsTab>('mine');

  const isMine = tab === 'mine';
  const data = isMine ? myCollections : savedLists;

  const openCreate = () => navigation.navigate('ListForm');

  /** Metadados: minhas listas mostram a atualização; salvas mostram o autor. */
  const captionFor = (list: GameList, gameCount: number): string => {
    const games = countLabel(gameCount, 'jogo', 'jogos');
    if (isMine) return `${games} · Atualizada ${formatRelativeDays(list.updatedAt)}`;
    const owner = getUserById(list.ownerId);
    return `${games} · por @${owner?.username ?? 'desconhecido'}`;
  };

  const header = (
    <View>
      {/* Cabeçalho padrão das abas: título, subtítulo e "+" à direita. */}
      <Header
        title="Listas"
        subtitle="Suas coleções, do seu jeito."
        actions={[{ icon: 'plus', onPress: openCreate, accessibilityLabel: 'Criar nova lista' }]}
      />

      <SegmentedControl options={TABS} value={tab} onChange={setTab} variant="separate" />

      {isMine ? (
        <Button title="Criar nova lista" icon="plus" onPress={openCreate} style={styles.createButton} />
      ) : null}

      <SectionHeader
        title={isMine ? 'Suas coleções' : 'Listas salvas'}
        rightText={countLabel(data.length, 'lista', 'listas')}
        style={styles.sectionHeader}
      />
    </View>
  );

  return (
    <ScreenContainer>
      <FlatList
        data={data}
        keyExtractor={(list) => list.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={ListSeparator}
        ListEmptyComponent={
          <EmptyState
            message={
              isMine ? 'Você ainda não criou nenhuma lista.' : 'Você ainda não salvou nenhuma lista.'
            }
          />
        }
        renderItem={({ item }) => {
          const games = getListGames(item.id);
          return (
            <ListCard
              list={item}
              coverUris={games.slice(0, 3).map((g) => g.coverUrl)}
              caption={captionFor(item, games.length)}
              onPress={() => navigation.navigate('ListDetails', { listId: item.id })}
            />
          );
        }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      />
    </ScreenContainer>
  );
}

/** Espaço entre os cards (~12pt, como no protótipo). */
function ListSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  createButton: {
    marginTop: spacing.lg,
  },
  sectionHeader: {
    marginTop: spacing.xxl,
  },
  separator: {
    height: spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.md,
  },
  cardText: {
    flex: 1,
  },
  cardCaption: {
    marginTop: spacing.xxs,
  },
});
