#!/bin/sh

# Replace env vars in JavaScript files
if [ -n "$VITE_API_URL" ]; then
    find /usr/share/nginx/html -type f -name '*.js' -exec sed -i "s|VITE_API_URL_PLACEHOLDER|$VITE_API_URL|g" {} \;
fi

exec "$@"