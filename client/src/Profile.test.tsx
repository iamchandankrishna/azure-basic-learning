// @vitest-environment jsdom

import {
  type AccountInfo,
  type IPublicClientApplication,
} from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { authenticate, storeBackendTokens } from './services/authService';
import Profile from './Profile';

vi.mock('@azure/msal-react', () => ({
  useMsal: vi.fn(),
}));
vi.mock('./services/authService', () => ({
  authenticate: vi.fn(),
  storeBackendTokens: vi.fn(),
}));

const account: AccountInfo = {
  homeAccountId: 'home-account-id',
  environment: 'login.microsoftonline.com',
  tenantId: 'tenant-id',
  username: 'person@outlook.com',
  localAccountId: 'local-account-id',
  name: 'Test Person',
};

const instance = {
  acquireTokenSilent: vi.fn(),
  loginRedirect: vi.fn(),
  logoutRedirect: vi.fn(),
} as unknown as IPublicClientApplication;

const renderProfile = async (): Promise<{
  container: HTMLDivElement;
  root: Root;
}> => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Profile />
      </MemoryRouter>,
    );
  });
  return { container, root };
};

describe('Profile authentication', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.mocked(useMsal).mockReset();
    vi.mocked(authenticate).mockReset();
    vi.mocked(storeBackendTokens).mockReset();
    vi.mocked(instance.acquireTokenSilent).mockReset();
    vi.mocked(useMsal).mockReturnValue({
      instance,
      accounts: [account],
      inProgress: 'none',
    } as unknown as ReturnType<typeof useMsal>);
  });

  it('creates a backend account and signs in', async () => {
    vi.mocked(instance.acquireTokenSilent).mockResolvedValue({
      accessToken: 'msal-token',
    } as never);
    vi.mocked(authenticate).mockResolvedValue({
      status: 'created',
      access_token: 'backend-token',
      refresh_token: 'refresh-token',
    });
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(container.textContent).toContain('Account created and signed in.');
    expect(storeBackendTokens).toHaveBeenCalledWith(
      'backend-token',
      'refresh-token',
    );
    await act(async () => root.unmount());
  });

  it('falls back from a 404 signin to signup', async () => {
    vi.mocked(instance.acquireTokenSilent).mockResolvedValue({
      accessToken: 'msal-token',
    } as never);
    vi.mocked(authenticate)
      .mockRejectedValueOnce(
        Object.assign(new Error('Missing'), { status: 404 }),
      )
      .mockResolvedValueOnce({
        status: 'created',
        access_token: 'backend-token',
        refresh_token: 'refresh-token',
      });
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(authenticate).toHaveBeenNthCalledWith(1, 'msal-token', 'signin');
    expect(authenticate).toHaveBeenNthCalledWith(2, 'msal-token', 'signup');
    expect(container.textContent).toContain('Account created and signed in.');
    await act(async () => root.unmount());
  });

  it('uses a stored signup action', async () => {
    sessionStorage.setItem('auth_action', 'signup');
    vi.mocked(instance.acquireTokenSilent).mockResolvedValue({
      accessToken: 'msal-token',
    } as never);
    vi.mocked(authenticate).mockResolvedValue({
      status: 'created',
      access_token: 'backend-token',
      refresh_token: 'refresh-token',
    });
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(authenticate).toHaveBeenCalledWith('msal-token', 'signup');
    expect(container.textContent).toContain('Account created and signed in.');
    await act(async () => root.unmount());
  });

  it('renders backend authentication errors', async () => {
    vi.mocked(instance.acquireTokenSilent).mockResolvedValue({
      accessToken: 'msal-token',
    } as never);
    vi.mocked(authenticate).mockRejectedValue(new Error('Backend failed'));
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(container.textContent).toContain('Backend failed');
    await act(async () => root.unmount());
  });

  it('renders fallback authentication errors', async () => {
    vi.mocked(instance.acquireTokenSilent).mockRejectedValue('failed');
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(container.textContent).toContain('Backend authentication failed.');
    await act(async () => root.unmount());
  });

  it('rejects an empty backend token', async () => {
    vi.mocked(instance.acquireTokenSilent).mockResolvedValue({
      accessToken: 'msal-token',
    } as never);
    vi.mocked(authenticate).mockResolvedValue({ status: 'created' });
    const { container, root } = await renderProfile();
    await act(async () => Promise.resolve());
    expect(container.textContent).toContain(
      'Backend did not return bearer tokens.',
    );
    await act(async () => root.unmount());
  });
});
