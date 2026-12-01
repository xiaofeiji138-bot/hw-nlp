#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dependencies=$(shasum -a 256 frontend/package.json frontend/package-lock.json)
stamp=frontend/node_modules/.ortho-dependencies
if [[ ! -f "$stamp" ]] || [[ "$(cat "$stamp")" != "$dependencies" ]]; then
  npm --prefix frontend ci
  printf '%s\n' "$dependencies" > "$stamp"
fi
npm --prefix frontend run build
port=${PORT:-7860}
python=${PYTHON:-python}
if [[ -z "${PYTHON:-}" && -x .venv/bin/python ]]; then
  python=.venv/bin/python
fi
printf '骨科问答地址 http://127.0.0.1:%s/\n' "$port"
exec "$python" -m uvicorn ortho.webapp:app --host 127.0.0.1 --port "$port"
