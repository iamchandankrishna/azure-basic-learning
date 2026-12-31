// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  apiClient,
  clearBackendToken,
  getBackendToken,
  getBackendRefreshToken,
  storeBackendToken,
  storeBackendRefreshToken,
  storeBackendTokens,
} from './apiClient';

describe('apiClient', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores, reads, and clears the backend token', () => {
    expect(getBackendToken()).toBeNull();
    storeBackendToken('token');
    expect(getBackendToken()).toBe('token');
    storeBackendRefreshToken('refresh');
    expect(getBackendRefreshToken()).toBe('refresh');
    clearBackendToken();
    expect(getBackendToken()).toBeNull();
  });

  it('handles unavailable session storage', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(getBackendToken()).toBeNull();
    expect(() => storeBackendToken('token')).not.toThrow();
    expect(() => storeBackendRefreshToken('refresh')).not.toThrow();
    expect(() => clearBackendToken()).not.toThrow();
  });

  it('uses a supplied bearer token and POST method', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({ ok: true }),
    } as unknown as Response);

    await expect(
      apiClient('/auth/signin', {
        method: 'POST',
        bearerToken: 'access-token',
      }),
    ).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith('http://localhost:8000/auth/signin', {
      method: 'POST',
      headers: { Authorization: 'Bearer access-token' },
    });
  });

  it('uses the stored token for a default GET request', async () => {
    storeBackendToken('stored-token');
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue(null),
    } as unknown as Response);

    await expect(apiClient('/users')).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledWith('http://localhost:8000/users', {
      method: 'GET',
      headers: { Authorization: 'Bearer stored-token' },
    });
  });

  it('sends no authorization header without a token', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new Error('invalid json')),
    } as unknown as Response);

    await expect(apiClient('/users')).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledWith('http://localhost:8000/users', {
      method: 'GET',
      headers: undefined,
    });
  });

  it('throws an API detail with status', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 404,
      json: vi.fn().mockResolvedValue({ detail: 'Not found' }),
    } as unknown as Response);

    await expect(apiClient('/users')).rejects.toMatchObject({
      message: 'Not found',
      status: 404,
    });
  });

  it('refreshes an expired stored token and retries the request', async () => {
    storeBackendTokens('expired-token', 'refresh-token');
    vi.mocked(fetch)
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: vi.fn().mockResolvedValue({ detail: 'Expired' }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({
          access_token: 'new-token',
          refresh_token: 'new-refresh',
        }),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({ ok: true }),
      } as unknown as Response);

    await expect(apiClient('/users')).resolves.toEqual({ ok: true });
    expect(fetch).toHaveBeenNthCalledWith(
      2,
      'http://localhost:8000/auth/refresh',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: 'refresh-token' }),
      },
    );
    expect(fetch).toHaveBeenNthCalledWith(3, 'http://localhost:8000/users', {
      method: 'GET',
      headers: { Authorization: 'Bearer new-token' },
    });
    expect(getBackendToken()).toBe('new-token');
    expect(getBackendRefreshToken()).toBe('new-refresh');
  });

  it('uses a fallback error for invalid error bodies', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      status: 500,
      json: vi.fn().mockResolvedValue({ detail: 42 }),
    } as unknown as Response);

    await expect(apiClient('/users')).rejects.toMatchObject({
      message: 'API request failed (500).',
      status: 500,
    });
  });
});
