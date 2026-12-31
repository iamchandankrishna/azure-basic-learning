#!/bin/sh
set -e

BACKEND_API_URL="${BACKEND_API_URL:-http://localhost:8000}"
export BACKEND_API_URL

envsubst '${VITE_MSAL_CLIENT_ID} ${VITE_MSAL_TENANT_ID} ${VITE_MSAL_REDIRECT_URI} ${VITE_MSAL_API_SCOPE} ${VITE_API_BASE_URL}' \
  < /usr/share/nginx/html/config.js.template \
  > /usr/share/nginx/html/config.js

envsubst '${BACKEND_API_URL}' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf
