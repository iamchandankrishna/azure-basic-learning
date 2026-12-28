import { useMsal } from '@azure/msal-react';
import { useEffect } from 'react';
import './Login.css';
import { useAuthStore } from './stores/authStore';

function Login() {
  const { instance, accounts } = useMsal();
  const account = useAuthStore((state) => state.account);
  const error = useAuthStore((state) => state.error);
  const isBusy = useAuthStore((state) => state.isBusy);
  const setAccount = useAuthStore((state) => state.setAccount);
  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);

  useEffect(() => {
    setAccount(accounts[0] ?? null);
  }, [accounts, setAccount]);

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

      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : null}
    </main>
  );
}

export default Login;
