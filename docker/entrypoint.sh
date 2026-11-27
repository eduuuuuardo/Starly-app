#!/bin/sh
# Instala dependencias la primera vez (o si cambió package-lock.json) y arranca Angular.
set -e

cd /app

if [ ! -f node_modules/.lock-hash ] || ! sha1sum -c node_modules/.lock-hash >/dev/null 2>&1; then
    echo ">> Instalando dependencias (npm ci)..."
    npm ci
    sha1sum package-lock.json > node_modules/.lock-hash
fi

exec "$@"
