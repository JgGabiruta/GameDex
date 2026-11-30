/**
 * session.ts — Guarda o token JWT entre aberturas do app.
 *
 * No celular o token vai para o Expo SecureStore (Keychain no iOS,
 * Keystore no Android) — nunca para o AsyncStorage, que não é criptografado.
 * Na versão web (sem SecureStore) cai para o localStorage do navegador.
 *
 * O token também fica em memória (`cachedToken`): o interceptor do axios lê
 * o token a cada requisição, e ir ao armazenamento seguro toda vez seria lento.
 */
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'gamedex.auth.token';

/** `undefined` = ainda não lido do armazenamento; `null` = sem sessão. */
let cachedToken: string | null | undefined;

const isWeb = Platform.OS === 'web';

/** localStorage só existe no navegador; protegido para não quebrar fora dele. */
function webStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

/** Token salvo (ou `null`). Falha de leitura conta como "sem sessão". */
export async function getToken(): Promise<string | null> {
  if (cachedToken !== undefined) return cachedToken;
  try {
    cachedToken = isWeb
      ? (webStorage()?.getItem(TOKEN_KEY) ?? null)
      : await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function saveToken(token: string): Promise<void> {
  cachedToken = token;
  try {
    if (isWeb) webStorage()?.setItem(TOKEN_KEY, token);
    else await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    // Sem persistência a sessão vale só até fechar o app — o login segue funcionando.
  }
}

export async function clearToken(): Promise<void> {
  cachedToken = null;
  try {
    if (isWeb) webStorage()?.removeItem(TOKEN_KEY);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // Nada a fazer: o token em memória já foi descartado.
  }
}
