import { getConfigValue } from '../runtimeConfig';

const apiBaseUrl =
  getConfigValue('VITE_API_BASE_URL') || 'https://azure-basic-learning-api.ashymushroom-f2711f52.centralindia.azurecontainerapps.io';

// TODO: Will remove this console log after testing is complete. It is here to verify that the API base URL is being correctly retrieved from the runtime configuration. 
console.log('API Base URL:', getConfigValue('VITE_API_BASE_URL'));
console.log('apiBaseUrl:', apiBaseUrl);

const BACKEND_TOKEN_KEY = 'backend_bearer_token';

export const getBackendToken = (): string | null =>
  typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage.getItem(BACKEND_TOKEN_KEY);

export const storeBackendToken = (token: string): void => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.setItem(BACKEND_TOKEN_KEY, token);
  }
};

export const clearBackendToken = (): void => {
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.removeItem(BACKEND_TOKEN_KEY);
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
  const response = await fetch(`${apiBaseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  const body = await response.json().catch(() => null);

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
