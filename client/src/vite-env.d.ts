/// <reference types="vite/client" />

interface RuntimeConfig {
  VITE_MSAL_CLIENT_ID?: string;
  VITE_MSAL_TENANT_ID?: string;
  VITE_MSAL_REDIRECT_URI?: string;
  VITE_MSAL_API_SCOPE?: string;
  VITE_API_BASE_URL?: string;
}

interface Window {
  __RUNTIME_CONFIG__?: RuntimeConfig;
}
