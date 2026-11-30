/**
 * SelectGameScreen — Modal "Escolher jogo".
 *
 * Reaproveitado em dois fluxos (definidos por `route.params.target`):
 *  - { type: 'log' }  → devolve o jogo ao modal "Registrar jogo" com
 *    `navigation.popTo('LogGame', { gameId })` (volta à rota existente e
 *    atualiza os parâmetros dela, em vez de empilhar outro LogGame).
 *  - { type: 'list' } → adiciona o jogo à lista e fecha. Jogos que já estão
 *    na lista aparecem com um "✓" e não podem ser escolhidos de novo.
 */
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, View } from 'react-native';

import {
  EmptyState,
  Feather,
  GameCard,
  Header,
  ICON_SIZE,
  ScreenContainer,
  TextField,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { RootStackScreenProps } from '../routes/types';
import { colors, layout, spacing } from '../theme';
import type { Game } from '../types';

export default function SelectGameScreen({ route, navigation }: RootStackScreenProps<'SelectGame'>) {
  const { target } = route.params;
  const { searchGames, getListById, addGameToList } = useGameDex();
  const [query, setQuery] = useState('');
  // Jogo sendo adicionado à lista (chamada à API em andamento): bloqueia a
  // lista para um segundo toque não adicionar outro jogo antes de fechar.
  const [addingId, setAddingId] = useState<string | null>(null);

  // Resultado da busca (lista completa quando a busca está vazia).
  const results = useMemo(() => searchGames(query), [searchGames, query]);

  // Jogos que já estão na lista de destino (só no fluxo "adicionar à lista").
  const listId = target.type === 'list' ? target.listId : null;
  const list = listId ? getListById(listId) : undefined;
  const alreadyInList = useMemo(() => new Set(list?.gameIds ?? []), [list]);

  const handleSelect = async (game: Game) => {
    if (target.type === 'log') {
      navigation.popTo('LogGame', { gameId: game.id });
      return;
    }
    if (addingId) return;
    setAddingId(game.id);
    const result = await addGameToList(target.listId, game.id);
    setAddingId(null);
    if (!result.ok) {
      Alert.alert('Não foi possível adicionar', result.error);
      return;
    }
    navigation.goBack();
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.screen}>
      {/* Cabeçalho padrão de modal: título + X (espaço inferior menor, pois a
          busca vem logo abaixo). */}
      <Header
        variant="modal"
        title="Escolher jogo"
        onClose={() => navigation.goBack()}
        style={styles.header}
      />

      <TextField
        leftIcon="search"
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar jogo"
        autoFocus
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        clearButtonMode="while-editing"
        containerStyle={styles.search}
      />

      <FlatList
        data={results}
        keyExtractor={(game) => game.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={<EmptyState message="Nenhum jogo encontrado." />}
        renderItem={({ item }) => {
          // Jogo já na lista: "✓" à direita e linha desabilitada.
          const added = alreadyInList.has(item.id);
          const adding = addingId === item.id;
          return (
            <GameCard
              game={item}
              variant="row"
              coverSize="sm"
              framed={false}
              subtitle={`${item.releaseYear} · ${item.developer}`}
              onPress={() => handleSelect(item)}
              disabled={added || addingId !== null}
              right={
                adding ? (
                  <ActivityIndicator color={colors.icon} />
                ) : added ? (
                  <Feather name="check" size={ICON_SIZE.md} color={colors.icon} />
                ) : null
              }
              accessibilityLabel={added ? `${item.title}, já está na lista` : item.title}
            />
          );
        }}
      />
    </ScreenContainer>
  );
}

/** Linha fina entre os resultados. */
function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: layout.screenPadding,
  },
  header: {
    paddingBottom: spacing.lg,
  },
  search: {
    marginBottom: spacing.sm,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
