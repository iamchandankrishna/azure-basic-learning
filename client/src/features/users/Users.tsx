import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import '../../shared/styles/app.css';
import { getBackendToken } from '../auth/authService';
import { getUsers, type LocalUser } from './usersService';

function Users() {
  const hasBackendToken = getBackendToken() !== null;
  const [users, setUsers] = useState<LocalUser[]>([]);
  const [usersError, setUsersError] = useState('');
  const [isLoading, setIsLoading] = useState(hasBackendToken);

  useEffect(() => {
    if (!hasBackendToken) {
      return;
    }

    void getUsers()
      .then(setUsers)
      .catch((error: unknown) => {
        setUsersError(
          error instanceof Error ? error.message : 'Failed to load users.',
        );
      })
      .finally(() => setIsLoading(false));
  }, [hasBackendToken]);

  return (
    <main className="auth-card">
      <nav className="route-nav" aria-label="Application routes">
        <NavLink to="/profile">Profile</NavLink>
        <NavLink to="/users">Users</NavLink>
      </nav>
      <span className="eyebrow">LOCAL ACCOUNTS</span>
      <h1>Signed-up users</h1>

      {!getBackendToken() ? (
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
