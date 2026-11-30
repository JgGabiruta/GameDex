/**
 * ProfileScreen (aba Perfil) — "GameDex · Perfil" do protótipo do Figma.
 *
 * Estrutura:
 *  - Cabeçalho "Perfil" + engrenagem (Configurações → Sair da conta).
 *  - Identidade (avatar, nome, @usuário, botão "Editar") e bio.
 *  - Card de estatísticas (Jogos · Resenhas · Seguidores · Seguindo).
 *  - Abas "Diário | Jogos | Resenhas".
 *
 * Componentes compartilhados: <Header> (cabeçalho), <GameCard> (favoritos,
 * "Último registro", "Seu diário", grade de jogos e folha de favoritos) e
 * <ReviewCard> (aba Resenhas). As estrelas vêm do <StarRating> dentro deles.
 *
 * A tela inteira é UMA FlatList: o topo do perfil fica no `ListHeaderComponent`
 * e os itens mudam conforme a aba (linhas do diário, fileiras da grade de
 * jogos ou cards de resenha). Assim a rolagem é única e as listas, que podem
 * crescer sem limite, continuam virtualizadas.
 */
import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  CoverImage,
  EmptyState,
  Feather,
  GameCard,
  Header,
  ICON_SIZE,
  ReviewCard,
  ScreenContainer,
  SectionHeader,
  SegmentedControl,
  TextField,
  type SegmentOption,
} from '../components';
import { MAX_BIO_LENGTH, MAX_FAVORITE_GAMES, useGameDex } from '../context/GameDexContext';
import type { MainTabScreenProps } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import {
  GAME_STATUS_LABELS,
  PLATFORM_SHORT_LABELS,
  type DiaryEntry,
  type Game,
  type User,
} from '../types';
import { formatShortDate } from '../utils/date';

// ---------------------------------------------------------------------------
// Constantes e tipos locais
// ---------------------------------------------------------------------------

type ProfileTab = 'diario' | 'jogos' | 'resenhas';

const TABS: readonly SegmentOption<ProfileTab>[] = [
  { key: 'diario', label: 'Diário' },
  { key: 'jogos', label: 'Jogos' },
  { key: 'resenhas', label: 'Resenhas' },
];

/** Colunas da grade da aba "Jogos". */
const GRID_COLUMNS = 3;

/** Itens da FlatList: cada aba usa um tipo diferente de linha. */
type ProfileItem =
  | { kind: 'diary'; key: string; entry: DiaryEntry }
  | { kind: 'gridRow'; key: string; entries: DiaryEntry[] }
  | { kind: 'review'; key: string; entry: DiaryEntry };

/** Quebra um array em fatias de `size` (fileiras da grade). */
function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
}

/** Números das estatísticas no formato pt-BR ("1.280"). */
const formatCount = (n: number) => n.toLocaleString('pt-BR');

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------

export default function ProfileScreen({ navigation }: MainTabScreenProps<'Profile'>) {
  const {
    currentUser,
    myDiary,
    lastEntry,
    myStats,
    favoriteGames,
    getGameById,
    signOut,
  } = useGameDex();

  const [tab, setTab] = useState<ProfileTab>('diario');
  const [editOpen, setEditOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);

  // Os 4 espaços dos favoritos: os que faltam viram placeholder (null).
  const favoriteSlots = useMemo(
    () => Array.from({ length: MAX_FAVORITE_GAMES }, (_, i) => favoriteGames[i] ?? null),
    [favoriteGames],
  );

  // Dados de cada aba, já no formato de item da FlatList.
  const items = useMemo<ProfileItem[]>(() => {
    if (tab === 'diario') {
      // "Seu diário": tudo menos o registro que já aparece em "Último registro".
      return myDiary
        .filter((e) => e.id !== lastEntry?.id)
        .map((entry): ProfileItem => ({ kind: 'diary', key: entry.id, entry }));
    }
    if (tab === 'jogos') {
      // Mesma regra da estatística "Jogos": registros "Quero Jogar" não contam.
      return chunk(myDiary.filter((e) => e.status !== 'quero_jogar'), GRID_COLUMNS).map((entries): ProfileItem => ({
        kind: 'gridRow',
        key: entries.map((e) => e.id).join('|'),
        entries,
      }));
    }
    return myDiary
      .filter((e) => e.review.trim().length > 0)
      .map((entry): ProfileItem => ({ kind: 'review', key: entry.id, entry }));
  }, [tab, myDiary, lastEntry]);

  // Todos os hooks ficam ACIMA deste retorno antecipado.
  if (!currentUser) return null;

  const openGame = (gameId: string) => navigation.navigate('GameDetails', { gameId });
  const openLog = (gameId: string) => navigation.navigate('LogGame', { gameId });

  /** Engrenagem: menu simples com "Sair da conta" (pede confirmação). */
  const openSettings = () => {
    Alert.alert('Configurações', undefined, [
      {
        text: 'Sair da conta',
        style: 'destructive',
        onPress: () =>
          Alert.alert('Sair da conta', 'Deseja mesmo sair do GameDex?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Sair', style: 'destructive', onPress: signOut },
          ]),
      },
      { text: 'Cancelar', style: 'cancel' },
    ]);
  };

  // -------------------------------------------------------------------------
  // Topo da lista (perfil + abas + seções fixas da aba Diário)
  // -------------------------------------------------------------------------

  const stats = [
    { label: 'Jogos', value: myStats.gamesCount },
    { label: 'Resenhas', value: myStats.reviewsCount },
    { label: 'Seguidores', value: myStats.followersCount },
    { label: 'Seguindo', value: myStats.followingCount },
  ];

  const lastGame = lastEntry ? getGameById(lastEntry.gameId) : undefined;

  // Jogos que podem virar favoritos: os do diário, exceto "Quero Jogar".
  const favoriteCandidates = myDiary
    .filter((e) => e.status !== 'quero_jogar')
    .map((e) => getGameById(e.gameId))
    .filter((g): g is Game => g !== undefined);

  const header = (
    <View>
      <Header
        title="Perfil"
        subtitle="Seu diário de jogos."
        actions={[{ icon: 'settings', onPress: openSettings, accessibilityLabel: 'Configurações' }]}
      />

      {/* Identidade: avatar | nome + @usuário | Editar */}
      <View style={styles.identityRow}>
        <Avatar uri={currentUser.avatarUrl} size={layout.avatarLg} />
        <View style={styles.identityText}>
          <Text style={textVariants.heading} numberOfLines={1}>
            {currentUser.name}
          </Text>
          <Text style={textVariants.caption} numberOfLines={1}>
            @{currentUser.username}
          </Text>
        </View>
        <Button
          title="Editar"
          variant="secondary"
          size="sm"
          onPress={() => setEditOpen(true)}
          accessibilityLabel="Editar perfil"
        />
      </View>

      {currentUser.bio ? <Text style={[textVariants.bodySecondary, styles.bio]}>{currentUser.bio}</Text> : null}

      {/* Estatísticas em 4 colunas iguais */}
      <Card style={styles.statsCard}>
        {stats.map((s) => (
          <View
            key={s.label}
            style={styles.statColumn}
            accessible
            accessibilityLabel={`${formatCount(s.value)} ${s.label}`}
          >
            <Text style={textVariants.heading}>{formatCount(s.value)}</Text>
            <Text style={textVariants.micro}>{s.label}</Text>
          </View>
        ))}
      </Card>

      <SegmentedControl options={TABS} value={tab} onChange={setTab} style={styles.tabs} />

      {tab === 'diario' ? (
        <View>
          {/* Jogos favoritos: sempre 4 espaços */}
          <SectionHeader
            title="Jogos favoritos"
            actionLabel="Editar"
            onAction={() => setFavoritesOpen(true)}
          />
          <View style={styles.favoritesRow}>
            {favoriteSlots.map((game, i) =>
              game ? (
                <GameCard
                  key={game.id}
                  game={game}
                  variant="poster"
                  aspectRatio={layout.favoriteAspectRatio}
                  onPress={() => openGame(game.id)}
                />
              ) : (
                // Espaço vazio: abre o editor de favoritos para preenchê-lo.
                <Pressable
                  key={`vazio-${i}`}
                  style={({ pressed }) => [styles.flex, pressed && styles.pressed]}
                  onPress={() => setFavoritesOpen(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Escolher jogo favorito"
                >
                  <CoverImage
                    uri={null}
                    width="100%"
                    aspectRatio={layout.favoriteAspectRatio}
                    borderRadius={radius.md}
                  />
                </Pressable>
              ),
            )}
          </View>

          {/* Último registro */}
          <SectionHeader title="Último registro" style={styles.sectionSpacing} />
          {lastEntry && lastGame ? (
            // Capa média + "Concluído · 12 nov. 2026" + estrelas + seta (›).
            <GameCard
              game={lastGame}
              variant="row"
              coverSize="md"
              rating={lastEntry.rating}
              subtitle={`${GAME_STATUS_LABELS[lastEntry.status]} · ${formatShortDate(
                lastEntry.finishedAt ?? lastEntry.updatedAt,
              )}`}
              onPress={() => openLog(lastEntry.gameId)}
              accessibilityHint="Abre o registro para editar"
            />
          ) : (
            <EmptyState message="Você ainda não registrou nenhum jogo." />
          )}

          {items.length > 0 ? (
            <SectionHeader title="Seu diário" style={styles.sectionSpacing} />
          ) : null}
        </View>
      ) : (
        <View style={styles.tabContentGap} />
      )}
    </View>
  );

  // -------------------------------------------------------------------------
  // Itens de cada aba
  // -------------------------------------------------------------------------

  const renderItem = ({ item }: { item: ProfileItem }) => {
    switch (item.kind) {
      case 'diary': {
        // "Seu diário": linha compacta sem moldura, com a nota do usuário.
        const { entry } = item;
        const game = getGameById(entry.gameId);
        if (!game) return null;
        return (
          <GameCard
            game={game}
            variant="row"
            coverSize="sm"
            framed={false}
            rating={entry.rating}
            subtitle={[
              GAME_STATUS_LABELS[entry.status],
              PLATFORM_SHORT_LABELS[entry.platform],
              formatShortDate(entry.updatedAt),
            ].join(' · ')}
            right={null}
            onPress={() => openLog(entry.gameId)}
            style={styles.diaryRow}
          />
        );
      }

      case 'gridRow':
        // Aba "Jogos": pôsteres em 3 colunas com o status embaixo do título.
        return (
          <View style={styles.gridRow}>
            {item.entries.map((entry) => {
              const game = getGameById(entry.gameId);
              if (!game) return <View key={entry.id} style={styles.flex} />;
              return (
                <GameCard
                  key={entry.id}
                  game={game}
                  variant="poster"
                  subtitle={GAME_STATUS_LABELS[entry.status]}
                  onPress={() => openGame(entry.gameId)}
                  accessibilityLabel={`${game.title}, ${GAME_STATUS_LABELS[entry.status]}`}
                />
              );
            })}
            {/* Completa a última fileira para as colunas manterem a largura. */}
            {Array.from({ length: GRID_COLUMNS - item.entries.length }, (_, i) => (
              <View key={`fill-${i}`} style={styles.flex} />
            ))}
          </View>
        );

      case 'review':
        // Aba "Resenhas": o mesmo card do feed (autor aparece como "Você").
        return (
          <ReviewCard
            entry={item.entry}
            variant="feed"
            onPressGame={openGame}
            style={styles.reviewCard}
          />
        );

      default: {
        // Se um novo tipo de item surgir sem tratamento, o TypeScript acusa aqui.
        const exhaustive: never = item;
        return exhaustive;
      }
    }
  };

  // Mensagem de lista vazia por aba (na aba Diário o "Último registro" já avisa).
  const emptyMessage =
    tab === 'jogos'
      ? 'Os jogos que você registrar aparecem aqui.'
      : tab === 'resenhas'
        ? 'Você ainda não escreveu resenhas.'
        : null;

  return (
    <ScreenContainer>
      <FlatList
        data={items}
        keyExtractor={(item) => item.key}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyMessage ? <EmptyState message={emptyMessage} /> : undefined}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />

      {/* Folhas montadas só quando abertas: o rascunho nasce dos dados atuais. */}
      {editOpen ? <EditProfileSheet user={currentUser} onClose={() => setEditOpen(false)} /> : null}
      {favoritesOpen ? (
        <FavoritesSheet
          // Só pré-seleciona favoritos que têm linha na folha; senão um
          // favorito "invisível" contaria no limite sem poder ser desmarcado.
          initialIds={currentUser.favoriteGameIds.filter((id) =>
            favoriteCandidates.some((g) => g.id === id),
          )}
          candidates={favoriteCandidates}
          onClose={() => setFavoritesOpen(false)}
        />
      ) : null}
    </ScreenContainer>
  );
}

// ---------------------------------------------------------------------------
// Componentes locais
// ---------------------------------------------------------------------------

/**
 * Folha "Editar perfil": nome e bio. O BottomSheet compartilhado já sobe
 * junto com o teclado (KeyboardAvoidingView interno).
 */
function EditProfileSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const { updateProfile } = useGameDex();
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio);
  // Enviando para a API: spinner no botão e nada de duplo toque.
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const result = await updateProfile({ name, bio });
    setSaving(false);
    if (!result.ok) {
      Alert.alert('Não foi possível salvar', result.error);
      return;
    }
    onClose();
  };

  return (
    <BottomSheet visible onClose={onClose} title="Editar perfil">
      <TextField
        label="Nome"
        value={name}
        onChangeText={setName}
        autoCapitalize="words"
        returnKeyType="next"
      />
      <TextField
        label="Bio"
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={MAX_BIO_LENGTH}
        showCounter
        placeholder="Conte um pouco sobre você."
      />
      <Button title="Salvar" onPress={save} loading={saving} />
    </BottomSheet>
  );
}

/** Folha "Jogos favoritos": escolhe até MAX_FAVORITE_GAMES jogos do diário. */
function FavoritesSheet({
  initialIds,
  candidates,
  onClose,
}: {
  initialIds: string[];
  candidates: Game[];
  onClose: () => void;
}) {
  const { setFavoriteGames } = useGameDex();
  const [selected, setSelected] = useState<string[]>(initialIds);
  const [saving, setSaving] = useState(false);

  const toggle = (gameId: string) => {
    if (selected.includes(gameId)) {
      setSelected(selected.filter((id) => id !== gameId));
      return;
    }
    if (selected.length >= MAX_FAVORITE_GAMES) {
      Alert.alert('Limite atingido', `Escolha no máximo ${MAX_FAVORITE_GAMES} jogos favoritos.`);
      return;
    }
    setSelected([...selected, gameId]);
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    const result = await setFavoriteGames(selected);
    setSaving(false);
    if (!result.ok) {
      Alert.alert('Não foi possível salvar', result.error);
      return;
    }
    onClose();
  };

  return (
    <BottomSheet visible onClose={onClose} title="Jogos favoritos">
      <Text style={textVariants.caption}>
        {selected.length} / {MAX_FAVORITE_GAMES} selecionados
      </Text>
      <FlatList
        data={candidates}
        keyExtractor={(game) => game.id}
        style={styles.sheetList}
        ListEmptyComponent={<EmptyState message="Registre jogos no diário para escolher seus favoritos." />}
        renderItem={({ item: game }) => {
          const isSelected = selected.includes(game.id);
          // Linha compacta do jogo; o "✓" à direita marca os escolhidos.
          // (O GameCard não aceita role "checkbox", então o estado vai no rótulo.)
          return (
            <GameCard
              game={game}
              variant="row"
              coverSize="sm"
              framed={false}
              showRating={false}
              onPress={() => toggle(game.id)}
              right={
                isSelected ? (
                  <Feather name="check" size={ICON_SIZE.md} color={colors.textPrimary} />
                ) : null
              }
              accessibilityLabel={`${game.title}, ${isSelected ? 'selecionado' : 'não selecionado'}`}
            />
          );
        }}
      />
      <Button title="Salvar" onPress={save} loading={saving} />
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxxl,
  },
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },

  // Identidade
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  identityText: {
    flex: 1,
    gap: spacing.xxs,
  },
  bio: {
    marginTop: spacing.lg,
  },

  // Estatísticas
  statsCard: {
    flexDirection: 'row',
    marginTop: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
  },
  statColumn: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
  },

  // Abas
  tabs: {
    marginTop: spacing.lg,
    marginBottom: spacing.xl,
  },
  tabContentGap: {
    height: spacing.xs,
  },

  // Aba Diário
  sectionSpacing: {
    marginTop: spacing.xxl,
  },
  favoritesRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  /** Linhas de "Seu diário" separadas por um fio, como uma lista. */
  diaryRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },

  // Aba Jogos
  gridRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },

  // Aba Resenhas
  reviewCard: {
    marginBottom: spacing.md,
  },

  // Folha de favoritos
  sheetList: {
    flexGrow: 0,
    flexShrink: 1,
  },
});
