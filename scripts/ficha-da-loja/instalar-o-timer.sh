#!/bin/sh
set -eu

aqui=$(cd "$(dirname "$0")" && pwd)
destino="$HOME/.config/systemd/user"
ambiente="$HOME/.config/pm-ficha-loja.env"

if [ ! -f "$ambiente" ]; then
  echo "falta $ambiente (modelo em docs/loja/ficha-automatica.md)" >&2
  exit 1
fi

mkdir -p "$destino"
cp "$aqui/ficha-da-loja.service" "$aqui/ficha-da-loja.timer" "$destino/"
systemctl --user daemon-reload
systemctl --user enable --now ficha-da-loja.timer
loginctl enable-linger "$USER"
systemctl --user list-timers ficha-da-loja.timer
