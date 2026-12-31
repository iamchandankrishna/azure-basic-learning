import { getConfigValue } from '../runtimeConfig';

const apiBaseUrl =
  getConfigValue('VITE_API_BASE_URL') || 'http://localhost:8000';

const BACKEND_TOKEN_KEY = 'backend_bearer_token';
const BACKEND_REFRESH_TOKEN_KEY = 'backend_refresh_token';

export const getBackendToken = (): string | null =>
  typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage.getItem(BACKEND_TOKEN_KEY);

export const storeBackendToken = (token: string): void => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(BACKEND_TOKEN_KEY, token);
  }
};

export const getBackendRefreshToken = (): string | null =>
  typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage.getItem(BACKEND_REFRESH_TOKEN_KEY);

export const storeBackendRefreshToken = (token: string): void => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(BACKEND_REFRESH_TOKEN_KEY, token);
  }
};

export const storeBackendTokens = (
  accessToken: string,
  refreshToken: string,
): void => {
  storeBackendToken(accessToken);
  storeBackendRefreshToken(refreshToken);
};

export const clearBackendToken = (): void => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(BACKEND_TOKEN_KEY);
    sessionStorage.removeItem(BACKEND_REFRESH_TOKEN_KEY);
  }
};

interface ApiRequestOptions {
  method?: 'GET' | 'POST';
  bearerToken?: string;
}

export const apiClient = async (
  path: string,
  options: ApiRequestOptions = {},
): Promise<unknown> => {
  const token = options.bearerToken ?? getBackendToken();
  const request = (bearerToken?: string) =>
    fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers: bearerToken
        ? { Authorization: `Bearer ${bearerToken}` }
        : undefined,
    });
  let response = await request(token ?? undefined);
  const body = await response.json().catch(() => null);

  if (
    response.status === 401 &&
    options.bearerToken === undefined &&
    getBackendRefreshToken()
  ) {
    const refreshToken = getBackendRefreshToken();
    const refreshResponse = await fetch(`${apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const refreshBody = await refreshResponse.json().catch(() => null);
    if (
      !refreshResponse.ok ||
      !refreshBody ||
      typeof refreshBody.access_token !== 'string' ||
      typeof refreshBody.refresh_token !== 'string'
    ) {
      clearBackendToken();
      const detail =
        refreshBody && typeof refreshBody.detail === 'string'
          ? refreshBody.detail
          : 'Backend token refresh failed.';
      throw new Error(detail);
    }
    storeBackendTokens(refreshBody.access_token, refreshBody.refresh_token);
    response = await request(refreshBody.access_token);
    const retryBody = await response.json().catch(() => null);
    if (!response.ok) {
      const detail =
        retryBody && typeof retryBody.detail === 'string'
          ? retryBody.detail
          : `API request failed (${response.status}).`;
      const error = new Error(detail) as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return retryBody;
  }

  if (!response.ok) {
    const detail =
      body && typeof body.detail === 'string'
        ? body.detail
        : `API request failed (${response.status}).`;
    const error = new Error(detail) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return body;
};
