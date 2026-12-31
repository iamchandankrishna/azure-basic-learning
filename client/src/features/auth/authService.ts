import { apiClient } from '../../shared/services/apiClient';

export {
  clearBackendToken,
  getBackendToken,
  getBackendRefreshToken,
  storeBackendToken,
  storeBackendRefreshToken,
  storeBackendTokens,
} from '../../shared/services/apiClient';

export type AuthEndpoint = 'signin' | 'signup';

export interface AuthResponse {
  status?: string;
  access_token?: string;
  refresh_token?: string;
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
