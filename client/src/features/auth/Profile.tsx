import { useMsal } from '@azure/msal-react';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import '../../shared/styles/app.css';
import { apiScope } from './msalConfig';
import { authenticate, storeBackendTokens } from './authService';
import { useAuthStore } from './authStore';

function Profile() {
  const { instance, accounts } = useMsal();
  const account = useAuthStore((state) => state.account);
  const error = useAuthStore((state) => state.error);
  const isBusy = useAuthStore((state) => state.isBusy);
  const setAccount = useAuthStore((state) => state.setAccount);
  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);
  const [backendMessage, setBackendMessage] = useState('');
  const [backendError, setBackendError] = useState('');

  useEffect(() => {
    setAccount(accounts[0] ?? null);
  }, [accounts, setAccount]);

  useEffect(() => {
    if (!account) {
      return;
    }

    const storedAction = sessionStorage.getItem('auth_action');
    const action: 'signin' | 'signup' =
      storedAction === 'signup' ? 'signup' : 'signin';
    sessionStorage.removeItem('auth_action');

    void instance
      .acquireTokenSilent({
        account,
        scopes: [apiScope],
      })
      .then(async ({ accessToken }) => {
        setBackendError('');
        setBackendMessage('');

        try {
          const result = await authenticate(accessToken, action);
          if (!result.access_token || !result.refresh_token) {
            throw new Error('Backend did not return bearer tokens.');
          }
          storeBackendTokens(result.access_token, result.refresh_token);
          setBackendMessage(
            result.status === 'created'
              ? 'Account created and signed in.'
              : 'Signed in successfully.',
          );
        } catch (error) {
          const status =
            error instanceof Error && 'status' in error
              ? (error as Error & { status?: number }).status
              : undefined;

          if (action === 'signin' && status === 404) {
            const result = await authenticate(accessToken, 'signup');
            if (!result.access_token || !result.refresh_token) {
              throw new Error('Backend did not return bearer tokens.', {
                cause: error,
              });
            }
            storeBackendTokens(result.access_token, result.refresh_token);
            setBackendMessage(
              result.status === 'created'
                ? 'Account created and signed in.'
                : 'Signed in successfully.',
            );
            return;
          }

          throw error;
        }
      })
      .catch((error: unknown) => {
        setBackendError(
          error instanceof Error
            ? error.message
            : 'Backend authentication failed.',
        );
      });
  }, [account, instance]);

  return (
    <main className="auth-card">
      <nav className="route-nav" aria-label="Application routes">
        <NavLink to="/profile">Profile</NavLink>
        <NavLink to="/users">Users</NavLink>
      </nav>
      <span className="eyebrow">MICROSOFT ACCOUNT</span>
      <h1>Sign in with Outlook</h1>
      <p>
        Use your Microsoft account to sign in securely with Microsoft identity
        platform.
      </p>

      {account ? (
        <section className="account" aria-label="Signed-in account">
          <div className="avatar" aria-hidden="true">
            {(account.name || account.username).charAt(0).toUpperCase()}
          </div>
          <div>
            <strong>{account.name || account.username}</strong>
            {account.name && <span>{account.username}</span>}
          </div>
        </section>
      ) : null}

      <button
        className="auth-button"
        type="button"
        disabled={isBusy}
        onClick={() => (account ? void logout(instance) : void login(instance))}
      >
        <span className="microsoft-logo" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        {isBusy
          ? 'Please wait...'
          : account
            ? 'Sign out'
            : 'Sign in with Microsoft'}
      </button>
      {!account ? (
        <button
          className="auth-button"
          type="button"
          disabled={isBusy}
          onClick={() => {
            sessionStorage.setItem('auth_action', 'signup');
            void login(instance);
          }}
        >
          Sign up with Microsoft
        </button>
      ) : null}

      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : null}
      {backendMessage ? (
        <p className="auth-success" role="status">
          {backendMessage}
        </p>
      ) : null}
      {backendError ? (
        <p className="auth-error" role="alert">
          {backendError}
        </p>
      ) : null}
    </main>
  );
}

export default Profile;
