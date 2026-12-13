#!/usr/bin/env bash
# Publica a landing (perpetualminer.com): monta a árvore de scripts/site/arvore-da-landing.txt a partir de um clone
# da main (e, se vier, de um clone do perpetualminer-site) e a copia com rsync para o destino.
#
#   scripts/site/publicar-a-landing.sh <clone da main> <destino> [<clone do perpetualminer-site>]
#
# <destino> é o que o rsync aceita: uma pasta (/var/www/perpetualminer.com) ou usuario@maquina:pasta.
# Faz isto e nada além:
#  - só escreve os arquivos da lista; nunca apaga nada do destino (um arquivo que saiu da lista fica lá até alguém tirá-lo);
#  - só copia o que mudou (comparação por conteúdo), então rodar de novo sem commit novo não mexe em nada;
#  - grava versao.json por último, com o commit da main (e do perpetualminer-site, ou null sem o clone dele): o
#    check "Publicação em dia" lê /versao.json e só confia nele se a árvore inteira já estiver no ar;
#  - recusa um clone com mudança não commitada ou arquivo fora do Git, porque o versao.json diria um commit que não é o que vai ao ar.
set -euo pipefail

LISTA=scripts/site/arvore-da-landing.txt

falhar() { echo "publicar-a-landing: $*" >&2; exit 1; }

[ $# -ge 2 ] && [ $# -le 3 ] || { echo "uso: $0 <clone da main> <destino> [<clone do perpetualminer-site>]" >&2; exit 2; }
main=$1
destino=$2
site=${3:-}
[ -n "$destino" ] && [ "$destino" != "/" ] || falhar "o destino '$destino' não vale"

commit_de() {
  [ -d "$1" ] || falhar "'$1' não é uma pasta"
  git -C "$1" rev-parse --verify HEAD || falhar "'$1' não é um clone do Git com commit"
}

limpo() {
  [ -z "$(git -C "$1" status --porcelain --untracked-files=no)" ] || falhar "o clone '$1' tem mudança não commitada; publique um commit, não uma árvore suja"
}

commit_da_main=$(commit_de "$main")
limpo "$main"
commit_do_site=null
if [ -n "$site" ]; then
  sha_do_site=$(commit_de "$site")
  limpo "$site"
  commit_do_site="\"$sha_do_site\""
fi
[ -f "$main/$LISTA" ] || falhar "a main $commit_da_main não tem $LISTA"

montagem=$(mktemp -d)
trap 'rm -rf "$montagem"' EXIT

while read -r repositorio origem aonde; do
  case "$repositorio" in ''|'#'*) continue ;; esac
  case "$repositorio" in
    main) clone=$main ;;
    site) clone=$site ;;
    *) falhar "a lista tem o repositório '$repositorio'; só existem main e site" ;;
  esac
  if [ -z "$clone" ]; then
    echo "publicar-a-landing: sem o clone do perpetualminer-site, '$aonde' não vai nesta rodada"
    continue
  fi
  git -C "$clone" ls-files --error-unmatch -- "$origem" > /dev/null 2>&1 || falhar "'$origem' não está no commit de $clone"
  mkdir -p "$montagem/$(dirname "$aonde")"
  cp "$clone/$origem" "$montagem/$aonde"
done < "$main/$LISTA"

printf '{"commit":"%s","site":%s}\n' "$commit_da_main" "$commit_do_site" > "$montagem.versao.json"
trap 'rm -rf "$montagem" "$montagem.versao.json"' EXIT

copiar() { rsync --recursive --checksum --itemize-changes --chmod=D755,F644 "$@"; }

copiar "$montagem/" "${destino%/}/"
copiar "$montagem.versao.json" "${destino%/}/versao.json"
echo "publicar-a-landing: main ${commit_da_main:0:7} em $destino"
