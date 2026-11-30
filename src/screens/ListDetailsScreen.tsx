/**
 * ListDetailsScreen — Detalhes de uma lista (tela empilhada sobre as abas).
 *
 * Mostra título, descrição, metadados e a grade de capas (3 colunas).
 * O que aparece no topo depende de quem é o dono:
 *  - Lista personalizada do usuário → menu "..." (Editar / Excluir).
 *  - Lista de outra pessoa → botão de salvar (marcador).
 *  - Wishlist "Quero jogar" → nada (não pode ser editada nem excluída).
 * O dono (inclusive da wishlist) pode adicionar jogos e remover com toque longo.
 */
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import {
  Button,
  EmptyState,
  GameCard,
  Header,
  ICON_SIZE,
  ScreenContainer,
  type HeaderAction,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { RootStackScreenProps } from '../routes/types';
import { colors, layout, spacing, textVariants } from '../theme';
import { WISHLIST_LIST_ID, type Game } from '../types';
import { formatRelativeDays } from '../utils/date';

/** Número de colunas da grade de capas. */
const COLUMNS = 3;
/** Espaço entre as capas da grade. */
const GRID_GAP = spacing.md;

export default function ListDetailsScreen({ route, navigation }: RootStackScreenProps<'ListDetails'>) {
  const { listId } = route.params;
  const {
    currentUser,
    getListById,
    getListGames,
    getUserById,
    isListSaved,
    toggleSavedList,
    deleteList,
    removeGameFromList,
  } = useGameDex();
  // Hooks chamados antes de qualquer retorno antecipado (regra dos hooks).
  const { width: screenWidth } = useWindowDimensions();
  // Ação em andamento no servidor (excluir, salvar, remover jogo): enquanto
  // não volta, novos toques são ignorados para não duplicar a chamada.
  const [busy, setBusy] = useState(false);

  const list = getListById(listId);
  const goBack = () => navigation.goBack();

  /** Executa uma ação da API marcando a tela como ocupada durante ela. */
  const runAction = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  // Lista inexistente (ex.: acabou de ser excluída): só a barra com voltar.
  if (!list) {
    return (
      <ScreenContainer edges={['top', 'bottom']}>
        <Header variant="stack" onBack={goBack} style={styles.topBar} />
        <EmptyState message="Lista não encontrada." />
      </ScreenContainer>
    );
  }

  const games = getListGames(list.id);
  const isWishlist = list.id === WISHLIST_LIST_ID;
  const isOwner = !!currentUser && list.ownerId === currentUser.id;
  const saved = !isOwner && isListSaved(list.id);

  const ownerUsername =
    getUserById(list.ownerId)?.username ?? (isOwner ? currentUser?.username : undefined);

  // Largura de cada capa: tela menos margens laterais e espaços entre colunas.
  const itemWidth = Math.floor(
    (screenWidth - layout.screenPadding * 2 - GRID_GAP * (COLUMNS - 1)) / COLUMNS,
  );

  const gameCount = `${games.length} ${games.length === 1 ? 'jogo' : 'jogos'}`;
  const meta = [
    gameCount,
    list.isPublic ? 'Pública' : 'Privada',
    ownerUsername ? `por @${ownerUsername}` : null,
    `Atualizada ${formatRelativeDays(list.updatedAt)}`,
  ]
    .filter((part): part is string => !!part)
    .join(' · ');

  // ---- Ações ----

  /** Confirmação antes de excluir de vez a lista. */
  const confirmDelete = () => {
    Alert.alert('Excluir lista', `Excluir "${list.title}"? Essa ação não pode ser desfeita.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Excluir',
        style: 'destructive',
        onPress: () =>
          runAction(async () => {
            const result = await deleteList(list.id);
            if (!result.ok) {
              Alert.alert('Não foi possível excluir', result.error);
              return;
            }
            navigation.goBack();
          }),
      },
    ]);
  };

  /** Menu "...": editar ou excluir a lista personalizada. */
  const openMenu = () => {
    Alert.alert(list.title, undefined, [
      { text: 'Editar lista', onPress: () => navigation.navigate('ListForm', { listId: list.id }) },
      { text: 'Excluir lista', style: 'destructive', onPress: confirmDelete },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  /** Salva/remove a lista de outra pessoa da aba "Salvas". */
  const handleToggleSaved = () =>
    runAction(async () => {
      const result = await toggleSavedList(list.id);
      if (!result.ok) Alert.alert('Não foi possível salvar', result.error);
    });

  /** Toque longo numa capa (só o dono): confirma e remove o jogo da lista. */
  const confirmRemoveGame = (game: Game) => {
    Alert.alert('Remover jogo', `Remover ${game.title} da lista?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: () =>
          runAction(async () => {
            const result = await removeGameFromList(list.id, game.id);
            if (!result.ok) Alert.alert('Não foi possível remover', result.error);
          }),
      },
    ]);
  };

  // ---- Topo: ação à direita do Header conforme o dono ----

  const actions: HeaderAction[] = [];
  if (isOwner && !isWishlist) {
    actions.push({ icon: 'more-horizontal', onPress: openMenu, accessibilityLabel: 'Opções da lista' });
  } else if (!isOwner) {
    // O Feather não tem marcador preenchido; por isso o Ionicons (via `element`).
    actions.push({
      // Chave estável: o rótulo alterna, mas o botão continua o mesmo.
      key: 'save',
      accessibilityState: { selected: saved },
      element: (
        <Ionicons
          name={saved ? 'bookmark' : 'bookmark-outline'}
          size={ICON_SIZE.lg}
          color={colors.icon}
        />
      ),
      onPress: handleToggleSaved,
      accessibilityLabel: saved ? 'Remover das listas salvas' : 'Salvar lista',
    });
  }

  // ---- Cabeçalho da lista (rola junto com a grade) ----

  const header = (
    <View style={styles.header}>
      <Text style={textVariants.display} accessibilityRole="header">
        {list.title}
      </Text>
      {list.description ? (
        <Text style={[textVariants.bodySecondary, styles.description]}>{list.description}</Text>
      ) : null}
      <Text style={[textVariants.caption, styles.meta]}>{meta}</Text>

      {isOwner ? (
        <Button
          title="Adicionar jogo"
          icon="plus"
          variant="secondary"
          onPress={() => navigation.navigate('SelectGame', { target: { type: 'list', listId: list.id } })}
          style={styles.addButton}
        />
      ) : null}
    </View>
  );

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      {/* Barra fixa (← voltar + ação); o título rola junto com a grade. */}
      <Header variant="stack" onBack={goBack} actions={actions} style={styles.topBar} />

      <FlatList
        data={games}
        keyExtractor={(game) => game.id}
        numColumns={COLUMNS}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState message="Esta lista ainda não tem jogos." />}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          // Capa vertical + título; largura fixa para a última linha não esticar.
          <GameCard
            game={item}
            variant="poster"
            onPress={() => navigation.navigate('GameDetails', { gameId: item.id })}
            onLongPress={isOwner && !busy ? () => confirmRemoveGame(item) : undefined}
            accessibilityLabel={
              isOwner ? `${item.title}. Toque longo para remover da lista` : item.title
            }
            style={[styles.gridItem, { width: itemWidth }]}
          />
        )}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // Header sem título: só a barra, com a margem lateral da tela e sem o
  // espaço inferior reservado ao título.
  topBar: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.none,
  },
  header: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
  },
  description: {
    marginTop: spacing.sm,
  },
  meta: {
    marginTop: spacing.sm,
  },
  addButton: {
    marginTop: spacing.lg,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  row: {
    gap: GRID_GAP,
    marginBottom: spacing.lg,
  },
  // O pôster usa flex: 1 por padrão; aqui a largura vem calculada.
  gridItem: {
    flex: 0,
  },
});
