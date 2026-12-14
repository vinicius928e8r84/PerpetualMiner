#!/usr/bin/env bash
# O comando único da medição de custo (#1036): prepara o .venv do repo (com o Pillow) se faltar e roda o medir.py.
#   bash prototipos/custo-medido/medir.sh            # ensaio grátis, ensaio de centavos e a rodada dos 50
#   bash prototipos/custo-medido/medir.sh gratis     # só o ensaio grátis (US$ 0)
#   bash prototipos/custo-medido/medir.sh painel 2.13
set -eu

RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
PYTHON="${PYTHON:-$RAIZ/.venv/bin/python}"

if ! "$PYTHON" -c "import PIL" >/dev/null 2>&1; then
  bash "$RAIZ/scripts/preparar-python.sh"
  PYTHON="$RAIZ/.venv/bin/python"
fi

cd "$RAIZ"
exec "$PYTHON" prototipos/custo-medido/medir.py "$@"
