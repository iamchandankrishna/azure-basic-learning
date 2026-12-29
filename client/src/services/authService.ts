const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export type AuthEndpoint = 'signin' | 'signup';

export interface AuthResponse {
  status?: string;
}

export const authenticate = async (
  accessToken: string,
  endpoint: AuthEndpoint,
): Promise<AuthResponse> => {
  const response = await fetch(`${apiBaseUrl}/auth/${endpoint}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      body && typeof body.detail === 'string'
        ? body.detail
        : `Backend ${endpoint} failed.`;
    const error = new Error(detail) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  return body as AuthResponse;
};
