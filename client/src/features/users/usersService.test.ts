import { beforeEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '../../shared/services/apiClient';
import { getUsers } from './usersService';

vi.mock('../../shared/services/apiClient', () => ({
  apiClient: vi.fn(),
}));

describe('usersService', () => {
  beforeEach(() => {
    vi.mocked(apiClient).mockReset();
  });

  it('returns valid users with nullable fields', async () => {
    vi.mocked(apiClient).mockResolvedValue([
      {
        subject: 'subject',
        tenant_id: 'tenant',
        email: null,
        name: null,
      },
    ]);

    await expect(getUsers()).resolves.toEqual([
      {
        subject: 'subject',
        tenant_id: 'tenant',
        email: null,
        name: null,
      },
    ]);
  });

  it.each([
    null,
    {},
    [{ subject: 'subject' }],
    [{ subject: 1, tenant_id: 'tenant', email: null, name: null }],
    [{ subject: 'subject', tenant_id: 1, email: null, name: null }],
    [{ subject: 'subject', tenant_id: 'tenant', email: 1, name: null }],
    [{ subject: 'subject', tenant_id: 'tenant', email: null, name: 1 }],
  ])('rejects an invalid users response: %j', async (body) => {
    vi.mocked(apiClient).mockResolvedValue(body);
    await expect(getUsers()).rejects.toThrow('The users response was invalid.');
  });
});
