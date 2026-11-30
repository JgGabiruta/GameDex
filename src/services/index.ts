/**
 * services/index.ts — Instâncias prontas da camada HTTP usadas pelo app.
 *
 *   config.ts     → URL da API (EXPO_PUBLIC_API_URL ou IP do Metro)
 *   session.ts    → token JWT no SecureStore
 *   http.ts       → axios + token + erros normalizados em português
 *   gamedexApi.ts → uma função por endpoint (sem dependências de Expo)
 *
 * O Contexto importa daqui; scripts Node importam direto de http.ts e
 * gamedexApi.ts (este arquivo depende de Expo).
 */
import { API_BASE_URL } from './config';
import { createGameDexApi } from './gamedexApi';
import { createHttpClient } from './http';
import { getToken } from './session';

export const http = createHttpClient({ baseURL: API_BASE_URL, getToken });
export const api = createGameDexApi(http);

export { API_BASE_URL } from './config';
export { clearToken, getToken, saveToken } from './session';
export { ApiError, getErrorMessage } from './http';
export type { GameDexApi } from './gamedexApi';
