/**
 * http.ts — Cliente HTTP do GameDex (Axios).
 *
 * Responsabilidades:
 *  - Anexar o token JWT ("Authorization: Bearer ...") em toda requisição.
 *  - Limitar o tempo de espera (15 s): sem isso, um servidor fora do ar
 *    deixaria o botão "carregando" para sempre.
 *  - NORMALIZAR qualquer falha num `ApiError` com mensagem em português,
 *    pronta para um Alert: a mensagem do servidor (`error.message`) quando
 *    existe, ou um texto amigável para falha de rede / tempo esgotado.
 *  - Avisar o app (`onUnauthorized`) quando o servidor responde 401 a uma
 *    requisição autenticada — o token expirou ou é inválido, então o
 *    Contexto encerra a sessão e volta para o Login.
 *
 * Este arquivo só depende do axios (nada de React Native/Expo), para poder
 * ser exercitado também a partir do Node.
 */
import axios, { AxiosError, type AxiosInstance, type AxiosRequestConfig } from 'axios';

import type { ApiErrorBody } from '../types';

/** Tempo máximo de uma requisição antes de desistir. */
export const REQUEST_TIMEOUT_MS = 15_000;

export const NETWORK_ERROR_MESSAGE =
  'Não foi possível conectar ao servidor. Verifique se a API do GameDex está rodando.';
export const TIMEOUT_ERROR_MESSAGE = 'O servidor demorou para responder. Tente novamente.';
export const SERVER_ERROR_MESSAGE = 'Erro interno no servidor. Tente novamente.';
export const UNKNOWN_ERROR_MESSAGE = 'Não foi possível concluir a ação. Tente novamente.';

/**
 * Erro normalizado da API. `status` é `null` quando nem houve resposta
 * (servidor desligado, sem internet, tempo esgotado).
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;

  constructor(message: string, status: number | null, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Converte qualquer erro em texto para o usuário (usado pelo Contexto). */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return UNKNOWN_ERROR_MESSAGE;
}

const isApiErrorBody = (data: unknown): data is ApiErrorBody =>
  typeof data === 'object' &&
  data !== null &&
  'error' in data &&
  typeof (data as ApiErrorBody).error?.message === 'string';

/** Traduz um erro do axios para `ApiError`. */
function toApiError(error: unknown): ApiError {
  if (!axios.isAxiosError(error)) {
    return new ApiError(UNKNOWN_ERROR_MESSAGE, null, 'UNKNOWN');
  }
  const { response } = error as AxiosError;
  if (!response) {
    const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
    return new ApiError(
      timedOut ? TIMEOUT_ERROR_MESSAGE : NETWORK_ERROR_MESSAGE,
      null,
      timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
    );
  }
  if (isApiErrorBody(response.data)) {
    return new ApiError(response.data.error.message, response.status, response.data.error.code);
  }
  return new ApiError(
    response.status >= 500 ? SERVER_ERROR_MESSAGE : UNKNOWN_ERROR_MESSAGE,
    response.status,
    response.status >= 500 ? 'INTERNAL' : 'UNKNOWN',
  );
}

export interface HttpClientOptions {
  baseURL: string;
  /** Lê o token atual (pode ser assíncrono, ex.: SecureStore). `null` = deslogado. */
  getToken: () => string | null | Promise<string | null>;
}

/** Cliente fino sobre o axios: devolve direto o corpo (`data`) da resposta. */
export interface HttpClient {
  readonly axios: AxiosInstance;
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>;
  post<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T>;
  put<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T>;
  patch<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T>;
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>;
  /**
   * Registra quem deve ser avisado quando uma requisição AUTENTICADA voltar
   * 401 (sessão expirada). Passe `null` para remover. Requisições sem token
   * (ex.: login com senha errada) não disparam o aviso.
   */
  onUnauthorized(handler: (() => void) | null): void;
}

export function createHttpClient({ baseURL, getToken }: HttpClientOptions): HttpClient {
  let unauthorizedHandler: (() => void) | null = null;

  const instance = axios.create({
    baseURL,
    timeout: REQUEST_TIMEOUT_MS,
    headers: { Accept: 'application/json' },
  });

  instance.interceptors.request.use(async (config) => {
    const token = await getToken();
    if (token) config.headers.set('Authorization', `Bearer ${token}`);
    return config;
  });

  instance.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      const apiError = toApiError(error);
      const sentToken =
        axios.isAxiosError(error) && Boolean(error.config?.headers?.get?.('Authorization'));
      if (apiError.status === 401 && sentToken) unauthorizedHandler?.();
      return Promise.reject(apiError);
    },
  );

  return {
    axios: instance,
    get: (url, config) => instance.get(url, config).then((r) => r.data),
    post: (url, body, config) => instance.post(url, body, config).then((r) => r.data),
    put: (url, body, config) => instance.put(url, body, config).then((r) => r.data),
    patch: (url, body, config) => instance.patch(url, body, config).then((r) => r.data),
    delete: (url, config) => instance.delete(url, config).then((r) => r.data),
    onUnauthorized(handler) {
      unauthorizedHandler = handler;
    },
  };
}
