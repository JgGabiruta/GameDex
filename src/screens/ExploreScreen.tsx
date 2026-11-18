/**
 * ExploreScreen (aba Explorar) — busca e descoberta de jogos.
 *
 * Layout (protótipo do Figma, "GameDex · Explorar"):
 *  - <Header> "Explorar" + subtítulo + lupa (foca o campo de busca).
 *  - Linha de busca: campo "Buscar jogos, pessoas e listas" + botão de filtro
 *    quadrado que abre a folha "Ordenar por".
 *  - Chips de gênero ("Todos", "RPG", "Indie"...).
 *  - Sem busca: "Em alta na comunidade · Esta semana" em grade de 2 colunas
 *    de <GameCard variant="grid"> (capa, selo "★ 4,7", título e "2022 · RPG").
 *  - Com busca: seções "Jogos" (mesma grade), "Pessoas" e "Listas"; as
 *    seções vazias somem.
 *
 * Toda a página é UMA FlatList: o cabeçalho (título, busca e chips) vai no
 * `ListHeaderComponent` e o conteúdo vira uma sequência de "linhas" tipadas
 * (título de seção, par de cards da grade, pessoa, lista). Assim a tela
 * inteira rola junto e trocar de modo (padrão ↔ busca) não exige mudar o
 * `numColumns` da lista — o que o React Native não permite em tempo real.
 */
import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItem,
  type TextInputInstance,
} from 'react-native';

import {
  Avatar,
  BottomSheet,
  Card,
  ChipRow,
  CoverStack,
  EmptyState,
  Feather,
  GameCard,
  Header,
  ICON_SIZE,
  ScreenContainer,
  SectionHeader,
  TextField,
  type SegmentOption,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { MainTabScreenProps } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import type { Game, GameList, User } from '../types';

// ===========================================================================
// Ordenação ("Ordenar por")
// ===========================================================================

type SortKey = 'trending' | 'rating' | 'recent' | 'az';

const SORT_OPTIONS: readonly { key: SortKey; label: string }[] = [
  { key: 'trending', label: 'Em alta' },
  { key: 'rating', label: 'Melhor avaliados' },
  { key: 'recent', label: 'Mais recentes' },
  { key: 'az', label: 'A–Z' },
];

/** Comparadores de cada critério (sempre aplicados sobre uma cópia do array). */
const SORTERS: Record<SortKey, (a: Game, b: Game) => number> = {
  trending: (a, b) => b.weeklyLogs - a.weeklyLogs,
  rating: (a, b) => b.averageRating - a.averageRating,
  recent: (a, b) => b.releaseYear - a.releaseYear,
  az: (a, b) => a.title.localeCompare(b.title, 'pt-BR'),
};

/** Chave do chip "Todos" (não colide com nenhum gênero real). */
const ALL_GENRES = '__todos__';
/** Quantos gêneros aparecem nos chips, além de "Todos". */
const MAX_GENRE_CHIPS = 6;
/** Gêneros em destaque, na ordem do protótipo (Todos, RPG, Indie, Aventura...). */
const FEATURED_GENRES = ['RPG', 'Indie', 'Aventura', 'Roguelike', 'Simulação', 'Ação'];

// ===========================================================================
// Linhas da FlatList
// ===========================================================================

/** Cada item da lista é um destes tipos; `key` é estável entre renders. */
type Row =
  | { type: 'section'; key: string; title: string; subtitle?: string; first: boolean }
  | { type: 'games'; key: string; games: Game[] }
  | { type: 'person'; key: string; user: User }
  | { type: 'list'; key: string; list: GameList }
  | { type: 'empty'; key: string; message: string };

/** Agrupa os jogos de 2 em 2 para montar a grade de duas colunas. */
function toGridRows(games: Game[], prefix: string): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < games.length; i += 2) {
    const pair = games.slice(i, i + 2);
    rows.push({ type: 'games', key: `${prefix}-${pair.map((g) => g.id).join('-')}`, games: pair });
  }
  return rows;
}

const pluralJogos = (n: number) => `${n} ${n === 1 ? 'jogo' : 'jogos'}`;

// ===========================================================================
// Tela
// ===========================================================================

export default function ExploreScreen({ navigation }: MainTabScreenProps<'Explore'>) {
  const {
    trendingGames,
    genres,
    searchGames,
    searchUsers,
    searchLists,
    getUserById,
    getListGames,
  } = useGameDex();

  const [query, setQuery] = useState('');
  const [genre, setGenre] = useState<string>(ALL_GENRES);
  const [sort, setSort] = useState<SortKey>('trending');
  const [sortSheetOpen, setSortSheetOpen] = useState(false);

  const listRef = useRef<FlatList<Row>>(null);
  const searchRef = useRef<TextInputInstance>(null);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const sortLabel = SORT_OPTIONS.find((o) => o.key === sort)?.label ?? '';

  // Chips: "Todos" + os gêneros em destaque (ordem do protótipo) e, depois,
  // os demais gêneros do catálogo, do mais comum ao menos comum.
  const genreOptions = useMemo<SegmentOption<string>[]>(() => {
    const ordered = [
      ...FEATURED_GENRES.filter((g) => genres.includes(g)),
      ...genres.filter((g) => !FEATURED_GENRES.includes(g)),
    ];
    return [
      { key: ALL_GENRES, label: 'Todos' },
      ...ordered.slice(0, MAX_GENRE_CHIPS).map((g) => ({ key: g, label: g })),
    ];
  }, [genres]);

  // Monta as linhas conforme o modo (padrão ou busca), o gênero e a ordenação.
  const rows = useMemo<Row[]>(() => {
    const applyFilters = (games: Game[]) =>
      games
        .filter((g) => genre === ALL_GENRES || g.genres.includes(genre))
        .sort(SORTERS[sort]);

    // ---- Modo padrão: "Em alta na comunidade" ----
    if (!isSearching) {
      // `filter` já devolve um array novo, então o `sort` não altera o contexto.
      const games = applyFilters(trendingGames);
      const header: Row =
        sort === 'trending'
          ? { type: 'section', key: 's-trending', title: 'Em alta na comunidade', subtitle: 'Esta semana', first: true }
          : { type: 'section', key: `s-${sort}`, title: sortLabel, first: true };
      if (games.length === 0) {
        return [header, { type: 'empty', key: 'empty-genre', message: 'Nenhum jogo encontrado neste gênero.' }];
      }
      return [header, ...toGridRows(games, 'trend')];
    }

    // ---- Modo busca: Jogos / Pessoas / Listas (seções vazias somem) ----
    const games = applyFilters(searchGames(trimmedQuery));
    const people = searchUsers(trimmedQuery);
    const lists = searchLists(trimmedQuery);

    const result: Row[] = [];
    if (games.length > 0) {
      result.push({ type: 'section', key: 's-games', title: 'Jogos', first: result.length === 0 });
      result.push(...toGridRows(games, 'search'));
    }
    if (people.length > 0) {
      result.push({ type: 'section', key: 's-people', title: 'Pessoas', first: result.length === 0 });
      result.push(...people.map<Row>((user) => ({ type: 'person', key: `u-${user.id}`, user })));
    }
    if (lists.length > 0) {
      result.push({ type: 'section', key: 's-lists', title: 'Listas', first: result.length === 0 });
      result.push(...lists.map<Row>((list) => ({ type: 'list', key: `l-${list.id}`, list })));
    }
    if (result.length === 0) {
      result.push({ type: 'empty', key: 'empty-search', message: `Nada encontrado para "${trimmedQuery}".` });
    }
    return result;
  }, [isSearching, trimmedQuery, genre, sort, sortLabel, trendingGames, searchGames, searchUsers, searchLists]);

  /** Lupa do cabeçalho: volta ao topo e coloca o cursor na busca. */
  const focusSearch = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    searchRef.current?.focus();
  };

  const openGame = (gameId: string) => navigation.navigate('GameDetails', { gameId });

  const renderItem: ListRenderItem<Row> = ({ item }) => {
    switch (item.type) {
      case 'section':
        return (
          <SectionHeader
            title={item.title}
            subtitle={item.subtitle}
            style={!item.first && styles.sectionSpacing}
          />
        );
      case 'games':
        return (
          <View style={styles.gridRow}>
            {item.games.map((game) => (
              <GameCard key={game.id} game={game} variant="grid" onPress={() => openGame(game.id)} />
            ))}
            {/* Linha ímpar: célula vazia para o último card manter meia largura. */}
            {item.games.length === 1 ? <View style={styles.gridCell} /> : null}
          </View>
        );
      case 'person':
        return (
          <PersonRow
            user={item.user}
            onPress={() => Alert.alert(item.user.name, 'Perfis de outras pessoas chegam em breve.')}
          />
        );
      case 'list': {
        const owner = getUserById(item.list.ownerId);
        const covers = getListGames(item.list.id).map((g) => g.coverUrl);
        return (
          <ListRow
            list={item.list}
            covers={covers}
            ownerUsername={owner?.username}
            onPress={() => navigation.navigate('ListDetails', { listId: item.list.id })}
          />
        );
      }
      case 'empty':
        return <EmptyState message={item.message} />;
    }
  };

  // Cabeçalho da lista. É passado como ELEMENTO (não como função) para o
  // campo de busca não ser recriado a cada tecla e não perder o foco.
  const listHeader = (
    <View>
      <Header
        variant="screen"
        title="Explorar"
        subtitle="Descubra sua próxima aventura."
        actions={[{ icon: 'search', onPress: focusSearch, accessibilityLabel: 'Buscar' }]}
      />

      <View style={styles.searchRow}>
        <TextField
          ref={searchRef}
          value={query}
          onChangeText={setQuery}
          leftIcon="search"
          placeholder="Buscar jogos, pessoas e listas"
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          accessibilityLabel="Buscar jogos, pessoas e listas"
          containerStyle={styles.searchField}
        />
        <Pressable
          onPress={() => setSortSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={`Ordenar por: ${sortLabel}`}
          style={({ pressed }) => [styles.filterButton, pressed && styles.filterButtonPressed]}
        >
          <Feather name="sliders" size={ICON_SIZE.md} color={colors.icon} />
        </Pressable>
      </View>

      <ChipRow options={genreOptions} value={genre} onChange={setGenre} style={styles.chips} />
    </View>
  );

  return (
    <ScreenContainer>
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      />

      <BottomSheet visible={sortSheetOpen} onClose={() => setSortSheetOpen(false)} title="Ordenar por">
        <View>
          {SORT_OPTIONS.map((option) => {
            const selected = option.key === sort;
            return (
              <Pressable
                key={option.key}
                onPress={() => {
                  setSort(option.key);
                  setSortSheetOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                style={({ pressed }) => [styles.sortOption, pressed && styles.sortOptionPressed]}
              >
                <Text style={[textVariants.body, styles.flex]}>{option.label}</Text>
                {selected ? <Feather name="check" size={ICON_SIZE.md} color={colors.textPrimary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </BottomSheet>
    </ScreenContainer>
  );
}

// ===========================================================================
// Componentes locais
// ===========================================================================

/** Resultado de pessoa: avatar + nome + @usuário. */
function PersonRow({ user, onPress }: { user: User; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${user.name}, @${user.username}`}
      style={({ pressed }) => [styles.personRow, pressed && styles.pressed]}
    >
      <Avatar uri={user.avatarUrl} size={layout.avatarMd} />
      <View style={styles.flex}>
        <Text style={textVariants.titleSm} numberOfLines={1}>
          {user.name}
        </Text>
        <Text style={textVariants.caption} numberOfLines={1}>
          @{user.username}
        </Text>
      </View>
      <Feather name="chevron-right" size={ICON_SIZE.md} color={colors.icon} />
    </Pressable>
  );
}

/** Resultado de lista: miniaturas + título + "8 jogos · por @usuario". */
function ListRow({
  list,
  covers,
  ownerUsername,
  onPress,
}: {
  list: GameList;
  covers: string[];
  ownerUsername?: string;
  onPress: () => void;
}) {
  const caption = ownerUsername
    ? `${pluralJogos(list.gameIds.length)} · por @${ownerUsername}`
    : pluralJogos(list.gameIds.length);
  return (
    <Card onPress={onPress} accessibilityLabel={`${list.title}, ${caption}`} style={styles.listCard}>
      <CoverStack uris={covers} />
      <View style={styles.flex}>
        <Text style={textVariants.titleSm} numberOfLines={1}>
          {list.title}
        </Text>
        <Text style={[textVariants.caption, styles.cardCaption]} numberOfLines={1}>
          {caption}
        </Text>
      </View>
      <Feather name="chevron-right" size={ICON_SIZE.md} color={colors.icon} />
    </Card>
  );
}

// ===========================================================================
// Estilos
// ===========================================================================

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.75,
  },

  // Busca + botão de filtro
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchField: {
    flex: 1,
  },
  filterButton: {
    width: layout.controlHeight,
    height: layout.controlHeight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
  },
  filterButtonPressed: {
    backgroundColor: colors.surfaceAlt,
  },
  chips: {
    marginTop: spacing.lg,
    marginBottom: spacing.xxl,
  },

  // Seções
  sectionSpacing: {
    marginTop: spacing.xl,
  },

  // Grade de 2 colunas (cada célula é um <GameCard variant="grid">, que já
  // ocupa `flex: 1`; a célula vazia abaixo só completa linhas ímpares).
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.xxxl,
  },
  gridCell: {
    flex: 1,
  },
  cardCaption: {
    marginTop: spacing.xxs,
  },

  // Pessoas e listas
  personRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },

  // Folha "Ordenar por"
  sortOption: {
    minHeight: layout.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  sortOptionPressed: {
    backgroundColor: colors.surfaceAlt,
  },
});
