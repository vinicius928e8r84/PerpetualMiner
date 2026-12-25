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
o_macos_esquece() {  # a lista de Itens de Início do macOS solta a linha sozinha, um pouco depois; se não soltar, o inventário reprova
  [ "$MAQUINA" = mac ] || return 0
  local i; for i in $(seq 0 10 300); do
    sudo -n sfltool dumpbtm > "$PROVA_SAIDAS/btm.txt" 2>&1 || { echo "Itens de Início: não deu para ler"; return; }
    grep -q prova-1132 "$PROVA_SAIDAS/btm.txt" || { echo "Itens de Início: o macOS não guarda mais nada, visto $i s depois do desfazer"; return; }
    sleep 10
  done; echo "Itens de Início: a linha AINDA está lá 300 s depois do desfazer"
}
rodada() {
  echo; echo "######## Anki $1"
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/antes-$1.json"
  bash "$AQUI/../prova.sh" "$MAQUINA" rapida | tee "$PROVA_SAIDAS/prova-$1.txt"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "PROVA COM O ANKI $1: NÃO PASSOU"; RUIM=1; }
  o_macos_esquece
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/depois-$1.json"
  echo; echo "== Inventário feito por fora, antes e depois"
  "$PY" "$AQUI/inventario.py" comparar "$PROVA_SAIDAS/antes-$1.json" "$PROVA_SAIDAS/depois-$1.json" | tee "$PROVA_SAIDAS/inventario-$1.txt"; [ "${PIPESTATUS[0]}" = 0 ] || RUIM=1
}
ficou() {  # o que ainda há da prova, visto por fora
  if [ "$MAQUINA" = mac ]; then
    ls -d "$HOME/Library/Application Support/PerpetualMiner Prova 1132" "$HOME/Library/LaunchAgents/com.perpetualminer.prova-1132.plist" 2>/dev/null
    launchctl print "gui/$(id -u)/com.perpetualminer.prova-1132" >/dev/null 2>&1 && echo "registro no launchd"
    curl -s -m 2 http://127.0.0.1:18732/health
  else
    ls -d "$(cygpath "$LOCALAPPDATA")/PerpetualMiner Prova 1133" "$(cygpath "$APPDATA")/Microsoft/Windows/Start Menu/Programs/Startup/PerpetualMiner Prova 1133.lnk" 2>/dev/null
    curl -s -m 2 http://127.0.0.1:18733/health
  fi
}
esperar_sumir() {  # nome, segundos
  local i; for i in $(seq "$2"); do [ -z "$(ficou)" ] && { echo "ok     $1: sumiu sozinha em até $i s, sem ninguém desfazer"; return; }; sleep 1; done
  echo "FALHOU $1: ficou"; ficou; RUIM=1
}
entrar_na_sessao() {  # Windows: faz o que a entrada na sessão faz com a pasta Inicializar
  powershell -NoProfile -Command 'Get-ChildItem ([Environment]::GetFolderPath("Startup")) -Filter "PerpetualMiner Prova 1133.lnk" | ForEach-Object { Start-Process $_.FullName }'
}
matar_no_meio() {  # validade, texto que dispara a morte, validade enquanto não confirma, espera antes de matar
  rm -rf "$PROVA_SAIDAS/queda"; mkdir -p "$PROVA_SAIDAS/queda"
  PROVA_SAIDAS="$PROVA_SAIDAS/queda" VALIDADE_S="$1" PROVISORIA_S="${3:-600}" PAUSA=300 bash "$AQUI/../prova.sh" "$MAQUINA" > "$PROVA_SAIDAS/queda.txt" 2>&1 &
  local pid=$! i
  for i in $(seq 1500); do grep -qs "$2" "$PROVA_SAIDAS"/queda/*/00[12]-*.txt && break; sleep 0.2; done
  [ -n "${4:-}" ] && sleep "$4"
  kill -9 "$pid"; if [ "$MAQUINA" = mac ]; then pkill -9 -x ssh; else taskkill //F //IM ssh.exe >/dev/null 2>&1; fi; wait "$pid" 2>/dev/null
  echo "       prova.sh e ssh mortos com SIGKILL depois de [$2]; ficou agora: $(ficou | tr '\n' ';')"
}
quedas() {
  echo; echo "######## quedas: ninguém roda o desfazer"
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/antes-quedas.json"
  local corte
  if [ "$MAQUINA" = mac ]; then
    matar_no_meio 60 '^INSTALADA' 600 15; esperar_sumir "prova.sh morto depois de instalar, vence rodando" 90
    for corte in '^macOS' '^registrando' '^1ª subida'; do matar_no_meio 86400 "$corte"; esperar_sumir "ssh cai no instalar, em $corte" 60; done
  else
    matar_no_meio 90 '^INSTALADA' 600 15; entrar_na_sessao; sleep 5; echo "       entrou antes de vencer: $(curl -s -m 2 http://127.0.0.1:18733/health)"; esperar_sumir "prova.sh morto depois de instalar, vence rodando" 150
    matar_no_meio 40 '^INSTALADA' 600 15; sleep 30; entrar_na_sessao; esperar_sumir "vence com a sessão fechada, e some ao entrar" 60
    for corte in 'build' '^pythonw' '^1ª subida' '^MONTADA'; do matar_no_meio 86400 "$corte" 60; sleep 70; echo "       70 s depois: $(ficou | tr '\n' ';')"; entrar_na_sessao; esperar_sumir "ssh cai no instalar, em $corte, e some no máximo ao entrar" 60; done
  fi
  bash "$AQUI/../prova.sh" "$MAQUINA" desfazer || RUIM=1
  o_macos_esquece
  "$PY" "$AQUI/inventario.py" tirar "$PROVA_SAIDAS/depois-quedas.json"
  "$PY" "$AQUI/inventario.py" comparar "$PROVA_SAIDAS/antes-quedas.json" "$PROVA_SAIDAS/depois-quedas.json" | tee "$PROVA_SAIDAS/inventario-quedas.txt"; [ "${PIPESTATUS[0]}" = 0 ] || RUIM=1
}
"$PY" "$AQUI/anki.py" preparar && abrir_o_anki || exit 1
sleep 330  # o Anki faz o próprio backup 5 minutos depois de abrir; a primeira foto vem depois dele
rodada aberto
fechar_o_anki || exit 1
rodada fechado
echo; echo "######## desfazer de novo, sem nada instalado"
bash "$AQUI/../prova.sh" "$MAQUINA" desfazer || RUIM=1
quedas
for f in $(find "$PROVA_SAIDAS" -name '0*.txt' | sort); do echo "::group::$(basename "$(dirname "$f")")/$(basename "$f")"; cat "$f"; echo "::endgroup::"; done
echo "RESULTADO $MAQUINA: $([ "$RUIM" = 0 ] && echo PASSOU || echo NÃO PASSOU)"
exit "$RUIM"
