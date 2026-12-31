import { apiClient } from '../../shared/services/apiClient';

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

export const getUsers = async (): Promise<LocalUser[]> => {
  const body = await apiClient('/users');

  if (!Array.isArray(body) || !body.every(isLocalUser)) {
    throw new Error('The users response was invalid.');
  }

  return body;
};
