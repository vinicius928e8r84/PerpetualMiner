#!/usr/bin/env bash
# Ensaia o prova.sh no Linux, sem Mac nem PC: as ferramentas dos dois sistemas são simuladas.
# Uso: PWSH=/caminho/do/pwsh bash prototipo/ensaio/ensaio.sh
set -u
AQUI="$(cd "$(dirname "$0")" && pwd -P)"
T="$(mktemp -d)"; export FAKE="$T/fake" PROVA_SAIDAS="$T/saidas" PM_MAC_TMP="$T/mactmp" PM_MAC_TRAVA="$T/trava" PM_MAC_SSH=mac PM_PC_SSH=pc PAUSA=1
export CASA="$T/casa" REAL_PATH="$PATH" ENSAIO="$AQUI" PWSH="${PWSH:-pwsh}"
mkdir -p "$FAKE" "$PM_MAC_TMP" "$PROVA_SAIDAS" "$T/py/python/bin"
printf '#!/bin/sh\nexec %s "$@"\n' "$(readlink -f "$(command -v python3)")" > "$T/py/python/bin/python3.14"; chmod +x "$T/py/python/bin/python3.14"
tar -czf "$FAKE/python.tar.gz" -C "$T/py" python
FALHAS=0
some() {  # espera até N s a prova sumir sozinha
  for _ in $(seq "$1"); do [ -e "$PASTA_MAC" ] || [ -e "$PLIST_MAC" ] || curl -s -m 1 http://127.0.0.1:18732/health >/dev/null || return 0; sleep 1; done
}
PASTA_MAC="$CASA/Library/Application Support/PerpetualMiner Prova 1132"; PLIST_MAC="$CASA/Library/LaunchAgents/com.perpetualminer.prova-1132.plist"
instalar_e_matar_a_prova() {  # validade em s: instala, e o prova.sh morre com SIGKILL, sem desfazer nada
  PATH="$AQUI/bin:$PATH" VALIDADE_S="$1" PAUSA=60 setsid bash "$P" mac > "$T/morta.txt" 2>&1 &
  local pid=$! i; for i in $(seq 300); do ls "$PROVA_SAIDAS"/mac-*/*-conferir.txt >/dev/null 2>&1 && break; sleep 0.2; done; sleep 3
  kill -9 -- "-$pid"; wait "$pid" 2>/dev/null
  if [ -e "$PASTA_MAC" ] && [ -s "$PROVA_SAIDAS/INSTALADA-mac.txt" ]; then echo "ok     prova.sh morto deixou a prova instalada, e isso está anotado"; else echo "FALHOU preparo do prova.sh morto"; FALHAS=1; fi
}
limpo() {
  rm -rf "$PROVA_SAIDAS"; mkdir -p "$PROVA_SAIDAS"
  rm -rf "$CASA" "$FAKE"/{dock,anki,mexe,trava_o_desfazer,explorer,entrou,agente}; mkdir -p "$CASA/Library/Application Support/Anki2/User 1" "$CASA/Roaming/Anki2/User 1" "$CASA/Local"
  echo dados > "$CASA/Library/Application Support/Anki2/User 1/collection.anki2"; echo dados > "$CASA/Roaming/Anki2/User 1/collection.anki2"
  echo 4000001 > "$FAKE/dock"; echo "PATH=\"$AQUI/bin:$PATH\"" > "$CASA/.bash_profile"
}
caso() {  # nome, código esperado, texto esperado, comando...
  local nome="$1" codigo="$2" texto="$3" saida rc; shift 3
  saida="$(PATH="$AQUI/bin:$PATH" timeout 400 "$@" 2>&1)"; rc=$?
  if [ "$rc" = "$codigo" ] && grep -q "$texto" <<< "$saida"; then echo "ok     $nome"; else echo "FALHOU $nome (saiu $rc)"; echo "$saida" | sed 's/^/       /'; FALHAS=1; fi
}
sobra() {
  if curl -s -m 1 "http://127.0.0.1:$1/health" >/dev/null || [ -e "$CASA/Library/Application Support/PerpetualMiner Prova 1132" ] || [ -n "$(ls "$CASA/Library/LaunchAgents" 2>/dev/null)" ] || [ -e "$CASA/Local/PerpetualMiner Prova 1133" ]; then echo "FALHOU sobrou algo da prova"; FALHAS=1; else echo "ok     nada sobrou"; fi
}
P="$AQUI/../prova.sh"
for m in ${CASOS:-${MAQUINAS:-mac windows}}; do
  [ "$m" = quedas ] && continue
  porta=18732; [ "$m" = windows ] && porta=18733
  limpo; caso "$m rapida" 0 "ANKI INTOCADO em desfazer" bash "$P" $m rapida; sobra $porta
  limpo; (for _ in $(seq 120); do ls "$PROVA_SAIDAS"/$m-*/*-conferir.txt >/dev/null 2>&1 && break; sleep 1; done; sleep 2; touch "$FAKE/entrou"; echo 4000002 > "$FAKE/dock"; PATH="$AQUI/bin:$PATH" launchctl sair_e_entrar) & 
  caso "$m inteira, o dono saiu, entrou e dormiu" 0 "Sair e entrar: a Ponte subiu sozinha" env LIMITE_MIN=2 bash "$P" $m; wait; sobra $porta
  limpo; caso "$m inteira, o dono não veio" 1 "Sair e entrar: NÃO VISTO" env LIMITE_MIN=0 bash "$P" $m; sobra $porta
  limpo; touch "$FAKE/mexe"; caso "$m, defeito plantado: o Anki foi mexido" 1 "ANKI MUDOU em instalar" bash "$P" $m rapida; sobra $porta
  limpo; touch "$FAKE/mexe"; echo 1 > "$FAKE/anki"; caso "$m, Anki aberto e em uso" 1 "ANKI EM USO em instalar" bash "$P" $m rapida; sobra $porta
  limpo; echo 2 > "$FAKE/trava_o_desfazer"; caso "$m, a máquina some no desfazer e volta" 0 "tentativa 2 de desfazer não terminou" bash "$P" $m rapida; sobra $porta
  limpo; echo 5 > "$FAKE/trava_o_desfazer"; caso "$m, a máquina some de vez" 1 "A PROVA CONTINUA INSTALADA" bash "$P" $m rapida
  rm "$FAKE/trava_o_desfazer"; caso "$m, o comando de desfazer tira depois" 0 "SAIU TUDO" bash "$P" $m desfazer; sobra $porta
  limpo; caso "$m desfazer sem nada instalado" 0 "SAIU TUDO" bash "$P" $m desfazer; sobra $porta
done
if [[ " ${MAQUINAS:-mac windows} " == *" mac "* ]]; then
  echo "-- quedas, no Mac"
  limpo; instalar_e_matar_a_prova 25; some 40; echo "vencida com a Ponte rodando:"; sobra 18732
  limpo; instalar_e_matar_a_prova 25; pkill -STOP -f 'Prova 1132/[p]onte.py'; sleep 25; pkill -CONT -f 'Prova 1132/[p]onte.py'; some 12; echo "vencida com o Mac dormindo, ao acordar:"; sobra 18732
  limpo; instalar_e_matar_a_prova 25; kill -9 "$(cat "$FAKE/agente")"; pkill -9 -f 'Prova 1132/[p]onte.py'; sleep 25
  PATH="$AQUI/bin:$PATH" launchctl bootstrap x "$PLIST_MAC"; some 12; echo "vencida com o Mac desligado, ao entrar na sessão:"; sobra 18732
  # o GitHub roda os passos com o SIGPIPE ignorado; no sshd ele vale, e é ele que a queda do ssh manda
  for corte in 'macOS' 'registrando' '1ª subida' 'ANKI, arquivos'; do
    limpo; PATH="$AQUI/bin:$PATH" HOME="$CASA" env --default-signal=PIPE bash "$AQUI/../ponte-mac/roteiro.sh" instalar 2>/dev/null | grep -m1 "^$corte" >/dev/null
    some 25; echo "ssh cai logo depois de [$corte]:"; sobra 18732
  done
fi
rm -rf "$T"; exit "$FALHAS"
