#!/usr/bin/env bash
set -eu

RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PYTHON="${PYTHON:-$RAIZ/.venv/bin/python}"

if ! "$PYTHON" -c "import PIL" >/dev/null 2>&1; then
  bash "$RAIZ/scripts/preparar-python.sh"
  PYTHON="$RAIZ/.venv/bin/python"
fi

cd "$RAIZ"
exec "$PYTHON" prototipos/custo-medido/medir.py "$@"
