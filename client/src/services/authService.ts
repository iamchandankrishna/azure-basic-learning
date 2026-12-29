import { apiClient } from './apiClient';

export {
  clearBackendToken,
  getBackendToken,
  storeBackendToken,
} from './apiClient';

export type AuthEndpoint = 'signin' | 'signup';

export interface AuthResponse {
  status?: string;
  access_token?: string;
  token_type?: string;
}

export const authenticate = async (
  accessToken: string,
  endpoint: AuthEndpoint,
): Promise<AuthResponse> => {
  const body = await apiClient(`/auth/${endpoint}`, {
    method: 'POST',
    bearerToken: accessToken,
  });

  return body as AuthResponse;
};
