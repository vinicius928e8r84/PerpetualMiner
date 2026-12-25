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
limpo() {
  rm -rf "$PROVA_SAIDAS"; mkdir -p "$PROVA_SAIDAS"
  rm -rf "$CASA" "$FAKE"/{dock,anki,mexe,trava_o_desfazer,explorer,entrou}; mkdir -p "$CASA/Library/Application Support/Anki2/User 1" "$CASA/Roaming/Anki2/User 1" "$CASA/Local"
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
for m in ${MAQUINAS:-mac windows}; do
  porta=18732; [ "$m" = windows ] && porta=18733
  limpo; caso "$m rapida" 0 "ANKI INTOCADO em desfazer" bash "$P" $m rapida; sobra $porta
  limpo; (until ls "$PROVA_SAIDAS"/$m-*/*-conferir.txt >/dev/null 2>&1; do sleep 1; done; sleep 2; touch "$FAKE/entrou"; echo 4000002 > "$FAKE/dock"; PATH="$AQUI/bin:$PATH" launchctl sair_e_entrar) & 
  caso "$m inteira, o dono saiu, entrou e dormiu" 0 "Sair e entrar: a Ponte subiu sozinha" env LIMITE_MIN=2 bash "$P" $m; wait; sobra $porta
  limpo; caso "$m inteira, o dono não veio" 1 "Sair e entrar: NÃO VISTO" env LIMITE_MIN=0 bash "$P" $m; sobra $porta
  limpo; touch "$FAKE/mexe"; caso "$m, defeito plantado: o Anki foi mexido" 1 "ANKI MUDOU em instalar" bash "$P" $m rapida; sobra $porta
  limpo; touch "$FAKE/mexe"; echo 1 > "$FAKE/anki"; caso "$m, Anki aberto e em uso" 1 "ANKI EM USO em instalar" bash "$P" $m rapida; sobra $porta
  limpo; echo 2 > "$FAKE/trava_o_desfazer"; caso "$m, a máquina some no desfazer e volta" 0 "tentativa 2 de desfazer não terminou" bash "$P" $m rapida; sobra $porta
  limpo; echo 5 > "$FAKE/trava_o_desfazer"; caso "$m, a máquina some de vez" 1 "A PROVA CONTINUA INSTALADA" bash "$P" $m rapida
  rm "$FAKE/trava_o_desfazer"; caso "$m, o comando de desfazer tira depois" 0 "SAIU TUDO" bash "$P" $m desfazer; sobra $porta
  limpo; caso "$m desfazer sem nada instalado" 0 "SAIU TUDO" bash "$P" $m desfazer; sobra $porta
done
rm -rf "$T"; exit "$FALHAS"
