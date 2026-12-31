// @vitest-environment jsdom

import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBackendToken } from './services/authService';
import { getUsers } from './services/usersService';
import Users from './Users';

vi.mock('./services/authService', () => ({
  getBackendToken: vi.fn(),
}));
vi.mock('./services/usersService', () => ({
  getUsers: vi.fn(),
}));

const renderUsers = async (): Promise<{
  container: HTMLDivElement;
  root: Root;
}> => {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(
      <MemoryRouter>
        <Users />
      </MemoryRouter>,
    );
  });
  return { container, root };
};

describe('Users', () => {
  beforeEach(() => {
    vi.mocked(getBackendToken).mockReset();
    vi.mocked(getUsers).mockReset();
  });

  it('asks the user to sign in without a backend token', async () => {
    vi.mocked(getBackendToken).mockReturnValue(null);
    const { container, root } = await renderUsers();
    expect(container.textContent).toContain(
      'Sign in on the profile route to view signed-up users.',
    );
    await act(async () => root.unmount());
  });

  it('renders users with names and emails', async () => {
    vi.mocked(getBackendToken).mockReturnValue('token');
    vi.mocked(getUsers).mockResolvedValue([
      {
        subject: 'subject-1',
        tenant_id: 'tenant',
        email: 'person@example.com',
        name: 'Person',
      },
      {
        subject: 'subject-2',
        tenant_id: 'tenant',
        email: null,
        name: null,
      },
    ]);
    const { container, root } = await renderUsers();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain('Person');
    expect(container.textContent).toContain('person@example.com');
    expect(container.textContent).toContain('subject-2');
    await act(async () => root.unmount());
  });

  it('renders the empty state', async () => {
    vi.mocked(getBackendToken).mockReturnValue('token');
    vi.mocked(getUsers).mockResolvedValue([]);
    const { container, root } = await renderUsers();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain('No signed-up users found.');
    await act(async () => root.unmount());
  });

  it('renders a getUsers error', async () => {
    vi.mocked(getBackendToken).mockReturnValue('token');
    vi.mocked(getUsers).mockRejectedValue(new Error('Load failed'));
    const { container, root } = await renderUsers();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain('Load failed');
    await act(async () => root.unmount());
  });

  it('uses the fallback users error', async () => {
    vi.mocked(getBackendToken).mockReturnValue('token');
    vi.mocked(getUsers).mockRejectedValue('failed');
    const { container, root } = await renderUsers();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.textContent).toContain('Failed to load users.');
    await act(async () => root.unmount());
  });
});
