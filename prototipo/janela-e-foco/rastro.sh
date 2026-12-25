#!/usr/bin/env bash
# PROTÓTIPO, só nas máquinas do GitHub: a linha que o macOS guarda em Itens de Início depois do desfazer. Some? Aparece na tela?
set -u
[ "${RUNNER_ENVIRONMENT:-}" = github-hosted ] || exit 2
AQUI="$(cd "$(dirname "$0")" && pwd -P)"; PASTA="$1"
linha() { sudo -n sfltool dumpbtm | awk 'BEGIN{RS="";ORS="\n\n"} /prova-1132/' ; }
olhar() { local l; l="$(linha)"; if [ -z "$l" ]; then echo "$1: o macOS não guarda mais nada"; else echo "$1: ainda guardada"; echo "$l" | grep -E 'Name|Disposition|URL|Identifier' ; fi; }
tela() { open "x-apple.systempreferences:com.apple.LoginItems-Settings.extension"; sleep 12; screencapture -x "$PASTA/$1.png"; osascript -e 'tell application "System Settings" to quit'; sleep 2; }
bash "$AQUI/../ponte-mac/roteiro.sh" instalar || exit 1
olhar "instalada"; tela itens-instalada
bash "$AQUI/../ponte-mac/roteiro.sh" desfazer || exit 1
for s in 0 30 90 180; do sleep "$s"; olhar "desfeita, mais $s s"; done
tela itens-desfeita; olhar "depois de abrir a tela de Itens de Início"
sudo killall backgroundtaskmanagementd; sleep 15; olhar "depois de reiniciar o serviço, como num religar"
tela itens-religado; olhar "no fim"
