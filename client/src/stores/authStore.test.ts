import { type AccountInfo } from '@azure/msal-browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { apiScope } from '../msalConfig';
import { type AuthClient, useAuthStore } from './authStore';

const account: AccountInfo = {
  homeAccountId: 'home-account-id',
  environment: 'login.microsoftonline.com',
  tenantId: 'tenant-id',
  username: 'person@outlook.com',
  localAccountId: 'local-account-id',
  name: 'Test Person',
};

const createMsalInstance = (): AuthClient => ({
  loginRedirect: vi.fn(),
  logoutRedirect: vi.fn(),
});

describe('authStore', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      location: {
        href: 'http://localhost:5173/',
        origin: 'http://localhost:5173',
      },
    });
    useAuthStore.setState({
      account: null,
      error: '',
      isBusy: false,
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });
  });

  it('stores the active account', () => {
    useAuthStore.getState().setAccount(account);

    expect(useAuthStore.getState().account).toBe(account);
  });

  it('starts Microsoft redirect login', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.loginRedirect).mockResolvedValue(undefined);

    await useAuthStore.getState().login(instance);

    expect(instance.loginRedirect).toHaveBeenCalledWith({
      scopes: [apiScope],
    });
    expect(useAuthStore.getState().isBusy).toBe(true);
  });

  it('captures a login error', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.loginRedirect).mockRejectedValue(
      new Error('Login denied'),
    );

    await useAuthStore.getState().login(instance);

    expect(useAuthStore.getState().error).toBe('Login denied');
    expect(useAuthStore.getState().isBusy).toBe(false);
  });

  it('uses the fallback login error', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.loginRedirect).mockRejectedValue('failed');

    await useAuthStore.getState().login(instance);

    expect(useAuthStore.getState().error).toBe(
      'Microsoft sign-in failed. Please try again.',
    );
  });

  it('does not logout without an account', async () => {
    const instance = createMsalInstance();
    await useAuthStore.getState().logout(instance);

    expect(instance.logoutRedirect).not.toHaveBeenCalled();
  });

  it('starts Microsoft redirect logout', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.logoutRedirect).mockResolvedValue(undefined);
    useAuthStore.getState().setAccount(account);

    await useAuthStore.getState().logout(instance);

    expect(instance.logoutRedirect).toHaveBeenCalledWith({
      account,
      postLogoutRedirectUri: window.location.origin,
    });
    expect(useAuthStore.getState().isBusy).toBe(true);
  });

  it('captures a logout error', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.logoutRedirect).mockRejectedValue(
      new Error('Logout denied'),
    );
    useAuthStore.getState().setAccount(account);

    await useAuthStore.getState().logout(instance);

    expect(useAuthStore.getState().error).toBe('Logout denied');
    expect(useAuthStore.getState().isBusy).toBe(false);
  });

  it('uses the fallback logout error', async () => {
    const instance = createMsalInstance();
    vi.mocked(instance.logoutRedirect).mockRejectedValue('failed');
    useAuthStore.getState().setAccount(account);

    await useAuthStore.getState().logout(instance);

    expect(useAuthStore.getState().error).toBe(
      'Microsoft sign-out failed. Please try again.',
    );
  });
});
