import { PublicClientApplication } from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import App from './App';

describe('App', () => {
  it('renders the Microsoft sign-in action', () => {
    const msalInstance = new PublicClientApplication({
      auth: {
        clientId: 'test-client-id',
        authority: 'https://login.microsoftonline.com/common',
      },
      cache: {
        cacheLocation: 'memoryStorage',
      },
    });

    const markup = renderToStaticMarkup(
      <MsalProvider instance={msalInstance}>
        <App />
      </MsalProvider>,
    );

    expect(markup).toContain('Sign in with Outlook');
    expect(markup).toContain('auth-button');
  });
});
