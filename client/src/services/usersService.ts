const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface LocalUser {
  subject: string;
  tenant_id: string;
  email: string | null;
  name: string | null;
}

const isLocalUser = (value: unknown): value is LocalUser => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const user = value as Record<string, unknown>;
  return (
    typeof user.subject === 'string' &&
    typeof user.tenant_id === 'string' &&
    (typeof user.email === 'string' || user.email === null) &&
    (typeof user.name === 'string' || user.name === null)
  );
};

export const getUsers = async (accessToken: string): Promise<LocalUser[]> => {
  const response = await fetch(`${apiBaseUrl}/users`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const detail =
      body && typeof body.detail === 'string'
        ? body.detail
        : 'Failed to load users.';
    throw new Error(detail);
  }

  if (!Array.isArray(body) || !body.every(isLocalUser)) {
    throw new Error('The users response was invalid.');
  }

  return body;
};
