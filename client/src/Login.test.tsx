// @vitest-environment jsdom

import {
  type AccountInfo,
  PublicClientApplication,
} from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';

import App from './App';
import { useAuthStore } from './stores/authStore';

const account: AccountInfo = {
  homeAccountId: 'home-account-id',
  environment: 'login.microsoftonline.com',
  tenantId: 'tenant-id',
  username: 'person@outlook.com',
  localAccountId: 'local-account-id',
  name: 'Test Person',
};

const createMsalInstance = () =>
  new PublicClientApplication({
    auth: {
      clientId: 'test-client-id',
      authority: 'https://login.microsoftonline.com/common',
    },
    cache: {
      cacheLocation: 'memoryStorage',
    },
  });

const renderApp = async (): Promise<{
  container: HTMLDivElement;
  root: Root;
}> => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(
      <MsalProvider instance={createMsalInstance()}>
        <MemoryRouter initialEntries={['/profile']}>
          <App />
        </MemoryRouter>
      </MsalProvider>,
    );
  });

  return { container, root };
};

describe('Login', () => {
  beforeEach(() => {
    useAuthStore.setState({
      account: null,
      error: '',
      isBusy: false,
    });
  });

  it('renders the Microsoft sign-in action', async () => {
    const { container, root } = await renderApp();

    expect(container.textContent).toContain('Sign in with Outlook');
    expect(container.querySelector('.auth-button')).not.toBeNull();

    await act(async () => root.unmount());
  });

  it('renders the signed-in account and authentication error', async () => {
    const { container, root } = await renderApp();

    await act(async () => {
      useAuthStore.setState({
        account,
        error: 'Authentication failed',
        isBusy: true,
      });
    });

    expect(container.textContent).toContain('Test Person');
    expect(container.textContent).toContain('person@outlook.com');
    expect(container.textContent).toContain('Authentication failed');
    expect(container.textContent).toContain('Please wait...');

    await act(async () => root.unmount());
  });

  it('renders an account without a display name', async () => {
    const { container, root } = await renderApp();

    await act(async () => {
      useAuthStore.setState({
        account: { ...account, name: undefined },
        error: '',
        isBusy: false,
      });
    });

    expect(container.textContent).toContain('person@outlook.com');
    expect(container.textContent).not.toContain('Test Person');

    await act(async () => root.unmount());
  });
});
