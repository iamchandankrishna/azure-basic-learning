import { type Configuration } from '@azure/msal-browser';

const clientId = import.meta.env.VITE_MSAL_CLIENT_ID;

if (!clientId) {
  throw new Error(
    'VITE_MSAL_CLIENT_ID is required. Add it to your .env.local file.',
  );
}

const tenantId = import.meta.env.VITE_MSAL_TENANT_ID || 'consumers';
export const apiScope =
  import.meta.env.VITE_MSAL_API_SCOPE ||
  `api://${clientId}/access_as_user`;

export const msalConfig: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri:
      import.meta.env.VITE_MSAL_REDIRECT_URI || window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
  },
};
