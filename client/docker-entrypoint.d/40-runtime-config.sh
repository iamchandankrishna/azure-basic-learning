#!/bin/sh
set -e

envsubst '${VITE_MSAL_CLIENT_ID} ${VITE_MSAL_TENANT_ID} ${VITE_MSAL_REDIRECT_URI} ${VITE_MSAL_API_SCOPE} ${VITE_API_BASE_URL}' \
  < /usr/share/nginx/html/config.js.template \
  > /usr/share/nginx/html/config.js
