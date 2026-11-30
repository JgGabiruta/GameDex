/**
 * LogGameScreen — Modal "Registrar jogo" (Registro/Avaliação), a função
 * central do GameDex.
 *
 * Fluxo:
 *  - Aberto pelo "+" (sem jogo) ou pelos Detalhes do Jogo (com `gameId`).
 *  - "Trocar" / o card vazio abrem o SelectGame, que volta para cá com
 *    `navigation.popTo('LogGame', { gameId })`.
 *  - Se o usuário já tem registro do jogo, o formulário abre preenchido e
 *    salvar ATUALIZA o registro (a API faz "upsert" por usuário + jogo).
 *
 * Estado: o formulário fica num componente interno com `key={gameId}`.
 * Quando o jogo muda, o React descarta o formulário antigo e cria um novo,
 * reinicializado a partir do registro do novo jogo (sem useEffect de sincronia).
 */
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  CoverImage,
  DateField,
  Feather,
  FieldLabel,
  GameCard,
  Header,
  ICON_SIZE,
  STATUS_ICONS,
  ScreenContainer,
  SelectField,
  StarRating,
  TextField,
  TextLink,
  type SelectOption,
} from '../components';
import { MAX_REVIEW_LENGTH, useGameDex } from '../context/GameDexContext';
import type { RootStackScreenProps } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import {
  GAME_STATUSES,
  GAME_STATUS_DATE_LABELS,
  GAME_STATUS_LABELS,
  PLATFORM_SHORT_LABELS,
  type Game,
  type GamePlatform,
  type GameStatus,
  type Rating,
} from '../types';

type Navigation = RootStackScreenProps<'LogGame'>['navigation'];

/** Opções do seletor "Status do jogo" (ícone + rótulo, como "✓ Concluído"). */
const STATUS_OPTIONS: SelectOption<GameStatus>[] = GAME_STATUSES.map((status) => ({
  value: status,
  label: GAME_STATUS_LABELS[status],
  icon: STATUS_ICONS[status],
}));


// ---------------------------------------------------------------------------
// Helpers de data e horas
// ---------------------------------------------------------------------------

/** ISO salvo → Date do campo. Sem data (ou inválida) → hoje. */
function isoToDate(iso: string | null | undefined): Date {
  if (!iso) return new Date();
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

/** Date do campo → ISO, fixando meio-dia para o fuso não "pular" o dia. */
function dateToISO(date: Date): string {
  const copy = new Date(date);
  copy.setHours(12, 0, 0, 0);
  return copy.toISOString();
}

/** Horas salvas → texto do campo, com vírgula decimal (18.5 → "18,5"). */
function hoursToText(hours: number | null | undefined): string {
  return hours == null ? '' : String(hours).replace('.', ',');
}

/**
 * Texto do campo → horas. Aceita vírgula ou ponto.
 * Vazio → `null` (não informado); texto inválido → `undefined`.
 */
function parseHours(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) return undefined;
  const value = Number(trimmed.replace(',', '.'));
  return Number.isFinite(value) ? value : undefined;
}

// ===========================================================================
// Tela
// ===========================================================================

export default function LogGameScreen({ route, navigation }: RootStackScreenProps<'LogGame'>) {
  const gameId = route.params?.gameId;

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        {/* A `key` recria o formulário sempre que o jogo escolhido muda. */}
        <LogGameForm key={gameId ?? 'none'} gameId={gameId} navigation={navigation} />
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

// ===========================================================================
// Formulário
// ===========================================================================

function LogGameForm({ gameId, navigation }: { gameId: string | undefined; navigation: Navigation }) {
  const { getGameById, getMyEntryForGame, saveDiaryEntry, removeDiaryEntry } = useGameDex();

  const game = gameId ? getGameById(gameId) : undefined;

  // "Foto" do registro existente no momento em que o formulário abriu. Assim
  // o título não muda para "Editar registro" durante a animação de saída
  // logo depois de salvar um registro novo.
  const [existing] = useState(() => (gameId ? getMyEntryForGame(gameId) : undefined));

  // ---- Estado dos campos (inicializado com o registro existente) ----
  const [status, setStatus] = useState<GameStatus>(existing?.status ?? 'zerado');
  const [platform, setPlatform] = useState<GamePlatform | null>(
    existing?.platform ?? game?.platforms[0] ?? null,
  );
  const [rating, setRating] = useState<Rating | null>(existing?.rating ?? null);
  // Datas separadas: trocar o status não apaga a data digitada no outro.
  const [startedAt, setStartedAt] = useState<Date>(() => isoToDate(existing?.startedAt));
  const [finishedAt, setFinishedAt] = useState<Date>(() => isoToDate(existing?.finishedAt));
  const [hoursText, setHoursText] = useState(() => hoursToText(existing?.hoursPlayed));
  const [review, setReview] = useState(existing?.review ?? '');
  const [containsSpoilers, setContainsSpoilers] = useState(existing?.containsSpoilers ?? false);
  const [sharedToFeed, setSharedToFeed] = useState(existing?.sharedToFeed ?? true);
  // Chamada à API em andamento: o botão que a disparou mostra o spinner e
  // os dois ficam bloqueados (evita salvar duas vezes ou salvar e remover juntos).
  const [pending, setPending] = useState<'save' | 'remove' | null>(null);

  // ---- Regras de exibição conforme o status ----
  const isWishlist = status === 'quero_jogar';
  const dateLabel = GAME_STATUS_DATE_LABELS[status];
  const editsStartDate = status === 'jogando';
  const hasReview = review.trim().length > 0;

  const openSelectGame = () => navigation.navigate('SelectGame', { target: { type: 'log' } });

  const handleSave = async () => {
    if (!game || !platform || pending) return;

    // Horas só valem para status diferentes de "Quero Jogar" (campo oculto).
    let hoursPlayed: number | null | undefined;
    if (!isWishlist) {
      hoursPlayed = parseHours(hoursText);
      if (hoursPlayed === undefined) {
        Alert.alert('Horas inválidas', 'Informe as horas jogadas usando apenas números. Ex.: 18 ou 12,5.');
        return;
      }
    }

    setPending('save');
    const result = await saveDiaryEntry({
      gameId: game.id,
      status,
      platform,
      rating: isWishlist ? null : rating,
      review,
      hoursPlayed,
      sharedToFeed,
      containsSpoilers: hasReview ? containsSpoilers : false,
      // Envia só a data do status atual; a outra fica como está (`undefined`).
      startedAt: status === 'jogando' ? dateToISO(startedAt) : undefined,
      finishedAt: status === 'zerado' || status === 'abandonado' ? dateToISO(finishedAt) : undefined,
    });
    setPending(null);

    if (!result.ok) {
      Alert.alert('Não foi possível salvar', result.error);
      return;
    }
    navigation.goBack();
  };

  const handleRemove = () => {
    if (!existing || !game || pending) return;
    Alert.alert('Remover do diário', `O registro de ${game.title} será apagado do seu diário.`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          setPending('remove');
          const result = await removeDiaryEntry(existing.id);
          setPending(null);
          if (!result.ok) {
            Alert.alert('Não foi possível remover', result.error);
            return;
          }
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Cabeçalho do modal: título, subtítulo e X para fechar (print). */}
      <Header
        variant="modal"
        title={existing ? 'Editar registro' : 'Registrar jogo'}
        subtitle="Mais um capítulo no seu diário."
        onClose={() => navigation.goBack()}
      />

      <View style={styles.fields}>
        <SelectedGameCard game={game} platform={platform} onSelect={openSelectGame} />

        <SelectField
          label="Status do jogo"
          value={status}
          options={STATUS_OPTIONS}
          onChange={setStatus}
        />

        {/* Plataforma: exigida pelo registro (não aparece no print). */}
        {game ? (
          <SelectField
            label="Plataforma"
            value={platform}
            options={game.platforms.map((p) => ({ value: p, label: p }))}
            onChange={setPlatform}
          />
        ) : null}

        {!isWishlist ? (
          <View>
            <FieldLabel label="Sua avaliação" />
            {/* Seletor com meia estrela; sem nota mostra "Toque para avaliar". */}
            <StarRating value={rating} onChange={setRating} hint="Toque para avaliar" />
          </View>
        ) : null}

        {dateLabel ? (
          <DateField
            label={dateLabel}
            value={editsStartDate ? startedAt : finishedAt}
            onChange={editsStartDate ? setStartedAt : setFinishedAt}
          />
        ) : null}

        {!isWishlist ? (
          <TextField
            label="Horas jogadas"
            labelRight="Opcional"
            value={hoursText}
            onChangeText={setHoursText}
            keyboardType="decimal-pad"
            placeholder="Ex.: 18"
            returnKeyType="done"
          />
        ) : null}

        <TextField
          label="Resenha"
          labelRight="Opcional"
          value={review}
          onChangeText={setReview}
          multiline
          maxLength={MAX_REVIEW_LENGTH}
          showCounter
          placeholder="O que você achou desse jogo?"
        />

        <View style={styles.checks}>
          {hasReview ? (
            <Checkbox label="Contém spoilers" checked={containsSpoilers} onChange={setContainsSpoilers} />
          ) : null}
          <Checkbox label="Compartilhar no feed" checked={sharedToFeed} onChange={setSharedToFeed} />
        </View>

        <View style={styles.actions}>
          <Button
            title="Salvar registro"
            onPress={handleSave}
            disabled={!game || !platform || pending === 'remove'}
            loading={pending === 'save'}
          />
          {existing ? (
            <Button
              title="Remover do diário"
              variant="secondary"
              icon="trash-2"
              onPress={handleRemove}
              disabled={pending === 'save'}
              loading={pending === 'remove'}
            />
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

// ===========================================================================
// Card do jogo selecionado ("Hollow Knight · 2017 · PC · Trocar")
// ===========================================================================

function SelectedGameCard({
  game,
  platform,
  onSelect,
}: {
  game: Game | undefined;
  platform: GamePlatform | null;
  onSelect: () => void;
}) {
  // Sem jogo: o card inteiro é tocável e convida a escolher. (O GameCard
  // exige um jogo, então este estado vazio é desenhado aqui mesmo.)
  if (!game) {
    return (
      <Card style={styles.emptyCard} onPress={onSelect} accessibilityLabel="Escolha um jogo">
        <CoverImage width={layout.rowCover.md.width} height={layout.rowCover.md.height} borderRadius={radius.sm} />
        <View style={styles.emptyInfo}>
          <Text style={textVariants.title}>Escolha um jogo</Text>
          <Text style={textVariants.caption}>Toque para selecionar</Text>
        </View>
        <Feather name="chevron-right" size={ICON_SIZE.md} color={colors.icon} />
      </Card>
    );
  }

  // Com jogo: card compartilhado em linha — "2017 · PC" e o link "Trocar".
  const subtitle = platform
    ? `${game.releaseYear} · ${PLATFORM_SHORT_LABELS[platform]}`
    : String(game.releaseYear);

  return (
    <GameCard
      game={game}
      variant="row"
      coverSize="md"
      showRating={false}
      subtitle={subtitle}
      right={<TextLink label="Trocar" onPress={onSelect} />}
    />
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  fields: {
    gap: spacing.xl,
  },
  // Estado vazio com as mesmas medidas do GameCard 'row'.
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  emptyInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  checks: {
    gap: spacing.lg,
  },
  actions: {
    gap: spacing.md,
  },
});
