import axios, { AxiosError } from "axios";

/** Every failed call reaches the UI in this one shape. `status` is 0 when the server was not reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

interface SessionHooks {
  getToken: () => string | null;
  /** The token the server was given is no longer accepted. */
  onSessionExpired: () => void;
}

let hooks: SessionHooks = { getToken: () => null, onSessionExpired: () => {} };

/** Connected from `main.ts`, so this module does not depend on the store or the router. */
export function connectSession(next: SessionHooks): void {
  hooks = next;
}

export const client = axios.create({ baseURL: "/api", timeout: 15_000 });

client.interceptors.request.use((config) => {
  const token = hooks.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function toApiError(error: AxiosError<{ error?: { code: string; message: string; fields?: Record<string, string> } }>): ApiError {
  const status = error.response?.status ?? 0;
  const body = error.response?.data?.error;
  if (body) return new ApiError(status, body.code, body.message, body.fields);
  // No envelope: the request never reached the API (network down, or the proxy could not connect).
  return new ApiError(status, "UNREACHABLE", "The server cannot be reached. Check your connection and try again.");
}

client.interceptors.response.use(undefined, (error: AxiosError<Parameters<typeof toApiError>[0]["response"]>) => {
  const apiError = toApiError(error as AxiosError<never>);
  // A wrong password is also a 401, but it was not sent with a token.
  const sentToken = Boolean(error.config?.headers?.Authorization);
  if (apiError.status === 401 && sentToken) hooks.onSessionExpired();
  return Promise.reject(apiError);
});
