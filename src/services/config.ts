/**
 * config.ts — Descobre o endereço da API do GameDex.
 *
 * Ordem de prioridade:
 *  1. `EXPO_PUBLIC_API_URL` (arquivo .env na raiz do app ou variável de
 *     ambiente), ex.: "https://gamedex-api.exemplo.com/api". Use para apontar
 *     para um servidor publicado ou quando a detecção automática falhar
 *     (ex.: Expo em modo túnel).
 *  2. O IP do computador que roda o Metro, lido de `Constants.expoConfig.hostUri`
 *     ("192.168.0.10:8081" → "http://192.168.0.10:3333/api"). É o caso comum
 *     no Expo Go: celular e computador na mesma rede Wi-Fi, e a API rodando
 *     no mesmo computador (`cd server && npm run dev`).
 *  3. Emulador Android sem hostUri, ou com o Metro em localhost
 *     (`npx expo start --localhost`): 10.0.2.2 é o "localhost" do computador.
 *     No Android, localhost/127.0.0.1 é o próprio aparelho, e o Expo só faz
 *     `adb reverse` da porta do Metro (8081), não da 3333. Num Android FÍSICO
 *     via USB em modo --localhost, rode `adb reverse tcp:3333 tcp:3333` ou
 *     defina EXPO_PUBLIC_API_URL.
 *  4. Por fim, localhost (simulador iOS / navegador).
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Porta padrão do servidor (server/.env → PORT). */
export const API_PORT = 3333;

/** Tira a barra final para não gerar "//" ao juntar com as rotas. */
const withoutTrailingSlash = (url: string) => url.replace(/\/+$/, '');

export function resolveApiBaseUrl(): string {
  // O Metro substitui `process.env.EXPO_PUBLIC_*` em tempo de build.
  const fromEnv = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (fromEnv) return withoutTrailingSlash(fromEnv);

  // "192.168.0.10:8081" (ou "localhost:8081") → só o host, sem a porta do Metro.
  const hostUri = Constants.expoConfig?.hostUri;
  const host = hostUri?.split(':')[0]?.trim();
  if (host) {
    const isLoopback = host === 'localhost' || host === '127.0.0.1';
    if (Platform.OS === 'android' && isLoopback) return `http://10.0.2.2:${API_PORT}/api`;
    return `http://${host}:${API_PORT}/api`;
  }

  if (Platform.OS === 'android') return `http://10.0.2.2:${API_PORT}/api`;
  return `http://localhost:${API_PORT}/api`;
}

/** URL base resolvida uma vez na inicialização do app. */
export const API_BASE_URL = resolveApiBaseUrl();
