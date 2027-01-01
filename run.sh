#!/bin/sh
set -eu
cd "$(dirname "$0")"
if [ ! -d .venv ]; then
  uv venv --python 3.11
  uv pip install -r requirements.txt
fi
if [ ! -d apps/web/node_modules ]; then npm --prefix apps/web ci; fi
npm --prefix apps/web run build
exec .venv/bin/python -m uvicorn apps.api.main:app --host 127.0.0.1 --port 8765

