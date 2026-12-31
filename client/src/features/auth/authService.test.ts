import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '../../shared/services/apiClient';
import { authenticate } from './authService';

vi.mock('../../shared/services/apiClient', () => ({
  apiClient: vi.fn(),
}));

describe('authService', () => {
  beforeEach(() => {
    vi.mocked(apiClient).mockReset();
  });

  it.each(['signin', 'signup'] as const)(
    'authenticates with the %s endpoint',
    async (endpoint) => {
      vi.mocked(apiClient).mockResolvedValue({
        status: 'created',
        access_token: 'backend-token',
        refresh_token: 'refresh-token',
      });

      await expect(authenticate('msal-token', endpoint)).resolves.toEqual({
        status: 'created',
        access_token: 'backend-token',
        refresh_token: 'refresh-token',
      });
      expect(apiClient).toHaveBeenCalledWith(`/auth/${endpoint}`, {
        method: 'POST',
        bearerToken: 'msal-token',
      });
    },
  );
});
