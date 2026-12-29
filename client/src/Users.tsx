import { useMsal } from '@azure/msal-react';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import './Login.css';
import { apiScope } from './msalConfig';
import { getUsers, type LocalUser } from './services/usersService';
import { useAuthStore } from './stores/authStore';

function Users() {
  const { instance, accounts } = useMsal();
  const account = useAuthStore((state) => state.account);
  const setAccount = useAuthStore((state) => state.setAccount);
  const [users, setUsers] = useState<LocalUser[]>([]);
  const [usersError, setUsersError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setAccount(accounts[0] ?? null);
  }, [accounts, setAccount]);

  useEffect(() => {
    if (!account) {
      setUsers([]);
      setUsersError('');
      setIsLoading(false);
      return;
    }

    setUsers([]);
    setUsersError('');
    setIsLoading(true);

    void instance
      .acquireTokenSilent({
        account,
        scopes: [apiScope],
      })
      .then(({ accessToken }) => getUsers(accessToken))
      .then(setUsers)
      .catch((error: unknown) => {
        setUsersError(
          error instanceof Error ? error.message : 'Failed to load users.',
        );
      })
      .finally(() => setIsLoading(false));
  }, [account, instance]);

  return (
    <main className="auth-card">
      <nav className="route-nav" aria-label="Application routes">
        <NavLink to="/profile">Profile</NavLink>
        <NavLink to="/users">Users</NavLink>
      </nav>
      <span className="eyebrow">LOCAL ACCOUNTS</span>
      <h1>Signed-up users</h1>

      {!account ? (
        <p>Sign in on the profile route to view signed-up users.</p>
      ) : usersError ? (
        <p className="auth-error" role="alert">
          {usersError}
        </p>
      ) : isLoading ? (
        <p>Loading users...</p>
      ) : users.length ? (
        <ul className="user-list">
          {users.map((user) => (
            <li key={user.subject}>
              <strong>{user.name || user.email || user.subject}</strong>
              {user.email && user.name ? <span>{user.email}</span> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p>No signed-up users found.</p>
      )}
    </main>
  );
}

export default Users;
