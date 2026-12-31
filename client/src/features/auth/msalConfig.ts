import { type Configuration } from '@azure/msal-browser';
import { getConfigValue } from '../../shared/config/runtimeConfig';

const clientId = getConfigValue('VITE_MSAL_CLIENT_ID');

if (!clientId) {
  throw new Error(
    'VITE_MSAL_CLIENT_ID is required. Add it to your .env.local file.',
  );
}

const tenantId = getConfigValue('VITE_MSAL_TENANT_ID') || 'consumers';
export const apiScope =
  getConfigValue('VITE_MSAL_API_SCOPE') || `api://${clientId}/access_as_user`;

export const msalConfig: Configuration = {
  auth: {
    clientId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    redirectUri:
      getConfigValue('VITE_MSAL_REDIRECT_URI') || window.location.origin,
  },
  cache: {
    cacheLocation: 'sessionStorage',
  },
};
