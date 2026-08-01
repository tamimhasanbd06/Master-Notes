#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22.13 or newer is required: https://nodejs.org/"
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing Master Notes dependencies..."
  npm install
fi

if command -v xdg-open >/dev/null 2>&1; then
  (sleep 2; xdg-open http://localhost:3010 >/dev/null 2>&1) &
fi

exec npm run dev
