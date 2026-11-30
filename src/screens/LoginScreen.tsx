/**
 * LoginScreen — "GameDex · Autenticação · RF-01".
 *
 * Uma única tela com duas abas (SegmentedControl "Entrar | Criar Conta"):
 *  - Entrar: e-mail OU nome de usuário + senha, "Esqueci minha senha".
 *  - Criar Conta: nome, usuário, e-mail e senha.
 * As duas abas compartilham o divisor "ou continue com", os botões sociais
 * (Google/Apple, simulados) e o rodapé que alterna entre os modos.
 *
 * Ao autenticar com sucesso NÃO navegamos: o Contexto marca o usuário como
 * logado e o RootStack troca sozinho para as abas (ver routes/index.tsx).
 * Por isso esta tela também não desenha a barra inferior do print.
 */
import { FontAwesome, Ionicons } from '@expo/vector-icons';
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
  ScreenContainer,
  SegmentedControl,
  TextDivider,
  TextField,
  TextLink,
  type SegmentOption,
} from '../components';
import { useGameDex } from '../context/GameDexContext';
import { DEMO_CREDENTIALS } from '../data/demoAccount';
import type { RootStackScreenProps } from '../routes/types';
import { colors, layout, radius, spacing, textVariants } from '../theme';
import type { SocialProvider } from '../types';

type AuthMode = 'signin' | 'signup';

/** Qual botão disparou a ação em andamento (para o spinner aparecer só nele). */
type PendingAction = 'submit' | 'reset' | SocialProvider;

const MODE_OPTIONS: readonly SegmentOption<AuthMode>[] = [
  { key: 'signin', label: 'Entrar' },
  { key: 'signup', label: 'Criar Conta' },
];

/** Tamanho do ícone de controle no topo e dos logos sociais (medidos no print). */
const LOGO_ICON_SIZE = 34;
const SOCIAL_ICON_SIZE = 18;

/** Em desenvolvimento os campos já vêm com a conta demo; em produção, vazios. */
const INITIAL_IDENTIFIER: string = __DEV__ ? DEMO_CREDENTIALS.identifier : '';
const INITIAL_PASSWORD: string = __DEV__ ? DEMO_CREDENTIALS.password : '';

export default function LoginScreen(_props: RootStackScreenProps<'Login'>) {
  const {
    signIn,
    signUp,
    signInWithProvider,
    requestPasswordReset,
    isAuthenticating,
    restoreError,
    retryRestore,
  } = useGameDex();
  const [retrying, setRetrying] = useState(false);

  const [mode, setMode] = useState<AuthMode>('signin');
  const [pending, setPending] = useState<PendingAction | null>(null);

  // Campos do modo "Entrar"
  const [identifier, setIdentifier] = useState(INITIAL_IDENTIFIER);
  const [password, setPassword] = useState(INITIAL_PASSWORD);

  // Campos do modo "Criar Conta"
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Refs para a tecla "próximo" do teclado pular de um campo para o outro
  const passwordRef = useRef<TextInputInstance>(null);
  const usernameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const newPasswordRef = useRef<TextInputInstance>(null);

  /**
   * Executa uma ação de autenticação marcando qual botão está carregando.
   * A guarda impede duplo envio: os botões ficam desabilitados durante o
   * loading, mas a tecla "ir" do teclado (onSubmitEditing) não.
   */
  async function run(action: PendingAction, task: () => Promise<void>) {
    if (isAuthenticating || pending) return;
    setPending(action);
    try {
      await task();
    } finally {
      // Se o login deu certo a tela já foi desmontada; no React 19 isso é inofensivo.
      setPending(null);
    }
  }

  const handleSignIn = () =>
    run('submit', async () => {
      const result = await signIn(identifier, password);
      if (!result.ok) Alert.alert('Não foi possível entrar', result.error);
    });

  const handleSignUp = () =>
    run('submit', async () => {
      const result = await signUp({ name, username, email, password: newPassword });
      if (!result.ok) Alert.alert('Não foi possível criar a conta', result.error);
    });

  const handleForgotPassword = () =>
    run('reset', async () => {
      const result = await requestPasswordReset(identifier);
      if (result.ok) {
        Alert.alert('Verifique seu e-mail', `Enviamos um link de redefinição para ${result.data}.`);
      } else {
        Alert.alert('Não foi possível redefinir a senha', result.error);
      }
    });

  const handleProvider = (provider: SocialProvider) =>
    run(provider, async () => {
      const result = await signInWithProvider(provider);
      if (!result.ok) Alert.alert('Não foi possível entrar', result.error);
    });

  /** "Tentar novamente" do aviso de sessão não restaurada. */
  async function handleRetryRestore() {
    if (retrying) return;
    setRetrying(true);
    try {
      await retryRestore();
    } finally {
      // Se a sessão voltou, a tela já foi desmontada; no React 19 isso é inofensivo.
      setRetrying(false);
    }
  }

  const busy = isAuthenticating || pending !== null || retrying;
  const isSignIn = mode === 'signin';

  return (
    <ScreenContainer edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Marca: controle + "GameDex" + slogan */}
          <View style={styles.brand}>
            <Ionicons name="game-controller-outline" size={LOGO_ICON_SIZE} color={colors.icon} />
            <Text style={[textVariants.display, styles.center]} accessibilityRole="header">
              GameDex
            </Text>
            <Text style={[textVariants.bodySecondary, styles.center]}>Seu diário definitivo de jogos</Text>
          </View>

          {/* Havia uma sessão salva, mas não deu para restaurá-la (API fora do ar, sem rede...). */}
          {restoreError ? (
            <View style={styles.restoreBanner} accessibilityRole="alert">
              <View style={styles.restoreHeader}>
                <Ionicons name="cloud-offline-outline" size={SOCIAL_ICON_SIZE} color={colors.icon} />
                <Text style={[textVariants.body, styles.restoreTitle]}>Não foi possível restaurar sua sessão</Text>
              </View>
              <Text style={textVariants.bodySecondary}>{restoreError}</Text>
              <Button
                variant="secondary"
                size="sm"
                title="Tentar novamente"
                onPress={handleRetryRestore}
                loading={retrying}
                disabled={busy}
              />
            </View>
          ) : null}

          <SegmentedControl
            variant="contained"
            options={MODE_OPTIONS}
            value={mode}
            onChange={setMode}
            style={styles.segment}
          />

          {isSignIn ? (
            <View style={styles.form}>
              <TextField
                label="E-mail ou Nome de Usuário"
                placeholder="Digite seu e-mail ou usuário"
                value={identifier}
                onChangeText={setIdentifier}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                autoComplete="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />
              <View>
                <TextField
                  ref={passwordRef}
                  label="Senha"
                  placeholder="Digite sua senha"
                  value={password}
                  onChangeText={setPassword}
                  password
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="password"
                  autoComplete="password"
                  returnKeyType="go"
                  onSubmitEditing={handleSignIn}
                />
                {/* "Esqueci minha senha" alinhado à direita, logo abaixo da caixa */}
                <View style={styles.forgotRow}>
                  <TextLink label="Esqueci minha senha" onPress={handleForgotPassword} />
                </View>
              </View>
              <Button
                title="Entrar"
                onPress={handleSignIn}
                loading={pending === 'submit'}
                disabled={busy}
              />
            </View>
          ) : (
            <View style={styles.form}>
              <TextField
                label="Nome"
                placeholder="Como você quer ser chamado"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                textContentType="name"
                autoComplete="name"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => usernameRef.current?.focus()}
              />
              <TextField
                ref={usernameRef}
                label="Nome de usuário"
                placeholder="@seuusuario"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="username"
                autoComplete="username-new"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => emailRef.current?.focus()}
              />
              <TextField
                ref={emailRef}
                label="E-mail"
                placeholder="seu@email.com"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                autoComplete="email"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => newPasswordRef.current?.focus()}
              />
              <TextField
                ref={newPasswordRef}
                label="Senha"
                placeholder="Mínimo de 6 caracteres"
                value={newPassword}
                onChangeText={setNewPassword}
                password
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="newPassword"
                autoComplete="new-password"
                returnKeyType="go"
                onSubmitEditing={handleSignUp}
              />
              <Button
                title="Criar conta"
                onPress={handleSignUp}
                loading={pending === 'submit'}
                disabled={busy}
              />
            </View>
          )}

          <TextDivider label="ou continue com" style={styles.divider} />

          {/* Login social simulado: entra com a conta de demonstração */}
          <View style={styles.social}>
            <Button
              variant="secondary"
              title="Continuar com Google"
              onPress={() => handleProvider('google')}
              loading={pending === 'google'}
              disabled={busy}
              leftElement={<FontAwesome name="google" size={SOCIAL_ICON_SIZE} color={colors.icon} />}
            />
            <Button
              variant="secondary"
              title="Continuar com Apple"
              onPress={() => handleProvider('apple')}
              loading={pending === 'apple'}
              disabled={busy}
              leftElement={<FontAwesome name="apple" size={SOCIAL_ICON_SIZE} color={colors.icon} />}
            />
          </View>

          {/* Rodapé: atalho para o outro modo (empurrado para o fim da tela) */}
          <View style={styles.footer}>
            <Text style={textVariants.caption}>{isSignIn ? 'Não tem uma conta? ' : 'Já tem uma conta? '}</Text>
            <TextLink
              label={isSignIn ? 'Cadastre-se' : 'Entrar'}
              bold
              onPress={() => setMode(isSignIn ? 'signup' : 'signin')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.huge - spacing.sm,
    paddingBottom: spacing.xxl,
  },
  center: {
    textAlign: 'center',
  },
  // Ícone, título e slogan empilhados e centralizados
  brand: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  segment: {
    marginTop: spacing.xxl,
  },
  restoreBanner: {
    marginTop: spacing.xxl,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  restoreHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  restoreTitle: {
    flex: 1,
    fontWeight: '600',
  },
  // ~24pt entre os grupos do formulário (rótulo→caixa = 8pt, vem do TextField)
  form: {
    marginTop: spacing.xxl,
    gap: spacing.xxl,
  },
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: spacing.md,
  },
  divider: {
    marginTop: spacing.xxl,
  },
  social: {
    marginTop: spacing.xxl,
    gap: spacing.md,
  },
  footer: {
    marginTop: 'auto',
    paddingTop: spacing.xxxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
});
