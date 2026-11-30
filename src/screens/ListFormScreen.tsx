/**
 * ListFormScreen — Modal de tela cheia para CRIAR ou EDITAR uma lista.
 *
 * Sem `listId` nos parâmetros = criar; com `listId` = editar (o formulário
 * abre preenchido). O cabeçalho segue o padrão do modal "Registrar jogo":
 * título grande com o "X" à direita e um subtítulo.
 *
 * Com `addGameId` (vindo de "Adicionar à lista › Nova lista" nos Detalhes do
 * Jogo), a lista nasce já com esse jogo e o modal volta para o jogo.
 */
import { useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from 'react-native';

import {
  Button,
  EmptyState,
  FieldLabel,
  Header,
  ScreenContainer,
  SegmentedControl,
  TextField,
  type SegmentOption,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import type { RootStackScreenProps } from '../routes/types';
import { layout, spacing, textVariants } from '../theme';
import { WISHLIST_LIST_ID } from '../types';

type Visibility = 'public' | 'private';

const VISIBILITY_OPTIONS: readonly SegmentOption<Visibility>[] = [
  { key: 'public', label: 'Pública' },
  { key: 'private', label: 'Privada' },
];

/** Explicação exibida abaixo do seletor de visibilidade. */
const VISIBILITY_HINTS: Record<Visibility, string> = {
  public: 'Qualquer pessoa pode ver e salvar.',
  private: 'Só você pode ver.',
};

const TITLE_MAX_LENGTH = 80;
const DESCRIPTION_MAX_LENGTH = 300;

export default function ListFormScreen({ route, navigation }: RootStackScreenProps<'ListForm'>) {
  const listId = route.params?.listId;
  const addGameId = route.params?.addGameId;
  const isEdit = listId !== undefined;
  const { currentUser, getListById, createList, updateList } = useGameDex();
  const descriptionRef = useRef<TextInputInstance>(null);

  // Lista sendo editada (só listas personalizadas do próprio usuário).
  const found = listId !== undefined ? getListById(listId) : undefined;
  const editing =
    found && found.id !== WISHLIST_LIST_ID && found.ownerId === currentUser?.id ? found : undefined;

  // Estado do formulário, inicializado com a lista existente (modo edição).
  const [title, setTitle] = useState(editing?.title ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [visibility, setVisibility] = useState<Visibility>(
    editing && !editing.isPublic ? 'private' : 'public',
  );
  // Enviando para a API: o botão mostra o spinner e não aceita outro toque.
  const [submitting, setSubmitting] = useState(false);

  const close = () => navigation.goBack();

  // Cabeçalho de modal: título grande, subtítulo e o "X" de fechar à direita.
  const header = (
    <Header
      variant="modal"
      title={isEdit ? 'Editar lista' : 'Nova lista'}
      subtitle="Organize seus jogos do seu jeito."
      onClose={close}
    />
  );

  // Modo edição com uma lista que não existe (ou não pertence ao usuário).
  if (isEdit && !editing) {
    return (
      <ScreenContainer edges={['top', 'bottom']}>
        <View style={styles.padded}>
          {header}
          <EmptyState message="Lista não encontrada." />
        </View>
      </ScreenContainer>
    );
  }

  const canSubmit = title.trim().length > 0;

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submit();
    } finally {
      setSubmitting(false);
    }
  }

  async function submit() {
    const input = {
      title,
      description,
      isPublic: visibility === 'public',
    };

    if (editing) {
      const result = await updateList(editing.id, input);
      if (!result.ok) {
        Alert.alert('Não foi possível salvar', result.error);
        return;
      }
      navigation.goBack();
      return;
    }

    const result = await createList({ ...input, gameIds: addGameId ? [addGameId] : undefined });
    if (!result.ok) {
      Alert.alert('Não foi possível criar a lista', result.error);
      return;
    }
    // Veio dos Detalhes do Jogo: a lista já nasceu com o jogo; volta para ele.
    if (addGameId) {
      navigation.goBack();
      return;
    }
    // Troca o modal pelos detalhes da lista recém-criada.
    navigation.replace('ListDetails', { listId: result.data.id });
  }

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      {/* Sobe o conteúdo quando o teclado abre (campo de descrição). */}
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView
          contentContainerStyle={styles.padded}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {header}

          <View style={styles.fields}>
            <TextField
              label="Nome da lista"
              value={title}
              onChangeText={setTitle}
              placeholder="Ex.: Favoritos de todos os tempos"
              maxLength={TITLE_MAX_LENGTH}
              autoCapitalize="sentences"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => descriptionRef.current?.focus()}
            />

            <TextField
              ref={descriptionRef}
              label="Descrição"
              labelRight="Opcional"
              value={description}
              onChangeText={setDescription}
              placeholder="Conte do que se trata esta lista"
              multiline
              maxLength={DESCRIPTION_MAX_LENGTH}
              showCounter
            />

            <View>
              <FieldLabel label="Visibilidade" />
              <SegmentedControl
                options={VISIBILITY_OPTIONS}
                value={visibility}
                onChange={setVisibility}
                variant="separate"
              />
              <Text style={[textVariants.caption, styles.hint]}>{VISIBILITY_HINTS[visibility]}</Text>
            </View>
          </View>

          <Button
            title={editing ? 'Salvar alterações' : 'Criar lista'}
            onPress={handleSubmit}
            disabled={!canSubmit}
            loading={submitting}
            style={styles.submit}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.xxl,
  },
  fields: {
    gap: spacing.xl,
  },
  hint: {
    marginTop: spacing.sm,
  },
  submit: {
    marginTop: spacing.xxxl,
  },
});
