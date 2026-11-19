#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ ! -d frontend/node_modules ]]; then
  npm --prefix frontend ci
fi
npm --prefix frontend run build
exec "${PYTHON:-python}" -m uvicorn ortho.webapp:app --host 127.0.0.1 --port "${PORT:-7860}"
