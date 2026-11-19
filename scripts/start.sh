#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
exec "${PYTHON:-python}" -m uvicorn ortho.webapp:app --host 127.0.0.1 --port "${PORT:-7860}"
