import { InteractionStatus } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { useState } from 'react';
import './App.css';

function App() {
  const { instance, accounts, inProgress } = useMsal();
  const [error, setError] = useState('');
  const account = accounts[0];
  const isBusy = inProgress !== InteractionStatus.None;

  const handleLogin = async () => {
    setError('');

    try {
      await instance.loginRedirect({
        scopes: ['User.Read'],
      });
    } catch (loginError) {
      setError(
        loginError instanceof Error
          ? loginError.message
          : 'Microsoft sign-in failed. Please try again.',
      );
    }
  };

  const handleLogout = async () => {
    if (!account) {
      return;
    }

    setError('');

    try {
      await instance.logoutRedirect({
        account,
        postLogoutRedirectUri: window.location.origin,
      });
    } catch (logoutError) {
      setError(
        logoutError instanceof Error
          ? logoutError.message
          : 'Microsoft sign-out failed. Please try again.',
      );
    }
  };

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
          account ? void handleLogout() : void handleLogin()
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

export default App;
