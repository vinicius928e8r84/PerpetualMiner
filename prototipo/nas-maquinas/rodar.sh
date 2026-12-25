#!/usr/bin/env bash
# PROTÓTIPO: a prova da Ponte numa máquina do GitHub, chegando por SSH como na do dono, com o Anki descartável aberto e depois fechado.
set -u
[ "${RUNNER_ENVIRONMENT:-}" = github-hosted ] || { echo "só nas máquinas do GitHub" >&2; exit 2; }
AQUI="$(cd "$(dirname "$0")" && pwd -P)"; MAQUINA="$1"; RUIM=0
export PROVA_SAIDAS="$GITHUB_WORKSPACE/saidas" PAUSA=5
export PM_NO_MAC_COM_A_TRAVA=1  # a trava é do Mac do dono; aqui a máquina é só desta prova
mkdir -p "$PROVA_SAIDAS"
PY=python3; [ "$MAQUINA" = windows ] && PY=python
abrir_o_anki() { if [ "$MAQUINA" = mac ]; then open -g /Applications/Anki.app; else powershell -NoProfile -Command 'Start-Process (Join-Path $env:PASTA_DO_ANKI "anki.exe")'; fi; "$PY" "$AQUI/anki.py" esperar; }
fechar_o_anki() {
  if [ "$MAQUINA" = mac ]; then pkill -TERM -x -i anki; else powershell -NoProfile -Command 'Get-Process anki | ForEach-Object { [void]$_.CloseMainWindow() }; Start-Sleep 8; Get-Process anki -ErrorAction SilentlyContinue | Stop-Process -Force'; fi
  "$PY" "$AQUI/anki.py" fechado; sleep 5
}
rodada() {
  echo; echo "######## Anki $1"
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/antes-$1.json"
  bash "$AQUI/../prova.sh" "$MAQUINA" rapida | tee "$PROVA_SAIDAS/prova-$1.txt"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "PROVA COM O ANKI $1: NÃO PASSOU"; RUIM=1; }
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/depois-$1.json"
  echo; echo "== Inventário feito por fora, antes e depois"
  "$PY" "$AQUI/inventario.py" comparar "$PROVA_SAIDAS/antes-$1.json" "$PROVA_SAIDAS/depois-$1.json" | tee "$PROVA_SAIDAS/inventario-$1.txt"; [ "${PIPESTATUS[0]}" = 0 ] || RUIM=1
}
"$PY" "$AQUI/anki.py" preparar && abrir_o_anki || exit 1
sleep 30
rodada aberto
fechar_o_anki || exit 1
rodada fechado
echo; echo "######## desfazer de novo, sem nada instalado"
bash "$AQUI/../prova.sh" "$MAQUINA" desfazer || RUIM=1
for f in $(find "$PROVA_SAIDAS" -name '0*.txt' | sort); do echo "::group::$(basename "$(dirname "$f")")/$(basename "$f")"; cat "$f"; echo "::endgroup::"; done
echo "RESULTADO $MAQUINA: $([ "$RUIM" = 0 ] && echo PASSOU || echo NÃO PASSOU)"
exit "$RUIM"
