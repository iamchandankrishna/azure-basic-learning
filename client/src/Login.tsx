import { useMsal } from '@azure/msal-react';
import { useEffect } from 'react';
import './Login.css';
import { apiScope } from './msalConfig';
import { useAuthStore } from './stores/authStore';

function Login() {
  const { instance, accounts } = useMsal();
  const account = useAuthStore((state) => state.account);
  const error = useAuthStore((state) => state.error);
  const isBusy = useAuthStore((state) => state.isBusy);
  const setAccount = useAuthStore((state) => state.setAccount);
  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);
  const apiBaseUrl =
    import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

  useEffect(() => {
    setAccount(accounts[0] ?? null);
  }, [accounts, setAccount]);

  useEffect(() => {
    if (!account) {
      return;
    }

    const action = sessionStorage.getItem('auth_action') || 'signin';
    sessionStorage.removeItem('auth_action');

    void instance
      .acquireTokenSilent({
        account,
        scopes: [apiScope],
      })
      .then(({ accessToken }) =>
        fetch(`${apiBaseUrl}/auth/${action}`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }),
      )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await response.text());
        }
      })
      .catch((error: unknown) => {
        console.error('Backend authentication failed', error);
      });
  }, [account, apiBaseUrl, instance]);

  return (
    <main className="auth-card">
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
        onClick={() =>
          account ? void logout(instance) : void login(instance)
        }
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
    </main>
  );
}

export default Login;
