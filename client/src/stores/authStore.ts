import {
  type AccountInfo,
  type IPublicClientApplication,
} from '@azure/msal-browser';
import { create } from 'zustand';
import { apiScope } from '../msalConfig';
import { clearBackendToken } from '../services/authService';

interface AuthState {
  account: AccountInfo | null;
  error: string;
  isBusy: boolean;
  setAccount: (account: AccountInfo | null) => void;
  login: (instance: AuthClient) => Promise<void>;
  logout: (instance: AuthClient) => Promise<void>;
}

export type AuthClient = Pick<
  IPublicClientApplication,
  'loginRedirect' | 'logoutRedirect'
>;

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export const useAuthStore = create<AuthState>((set, get) => ({
  account: null,
  error: '',
  isBusy: false,
  setAccount: (account) => set({ account }),
  login: async (instance) => {
    set({ error: '', isBusy: true });

    try {
      await instance.loginRedirect({
        scopes: [apiScope],
      });
    } catch (error) {
      set({
        error: getErrorMessage(
          error,
          'Microsoft sign-in failed. Please try again.',
        ),
        isBusy: false,
      });
    }
  },
  logout: async (instance) => {
    const account = get().account;
    clearBackendToken();

    if (!account) {
      return;
    }

    set({ error: '', isBusy: true });

    try {
      await instance.logoutRedirect({
        account,
        postLogoutRedirectUri: window.location.origin,
      });
    } catch (error) {
      set({
        error: getErrorMessage(
          error,
          'Microsoft sign-out failed. Please try again.',
        ),
        isBusy: false,
      });
    }
  },
}));
