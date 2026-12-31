export type RuntimeConfigKey =
  | 'VITE_MSAL_CLIENT_ID'
  | 'VITE_MSAL_TENANT_ID'
  | 'VITE_MSAL_REDIRECT_URI'
  | 'VITE_MSAL_API_SCOPE'
  | 'VITE_API_BASE_URL';

export const getConfigValue = (
  key: RuntimeConfigKey,
): string | undefined => {
  const runtimeValue =
    typeof window === 'undefined'
      ? undefined
      : window.__RUNTIME_CONFIG__?.[key];
  if (runtimeValue) {
    return runtimeValue;
  }

  const viteValue = import.meta.env[key];
  return typeof viteValue === 'string' ? viteValue : undefined;
};
