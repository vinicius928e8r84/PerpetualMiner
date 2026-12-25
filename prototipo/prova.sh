#!/usr/bin/env bash
# PROTÓTIPO: a prova da Ponte no Mac ou no PC do dono, com um comando só (tickets 1132 e 1133 do mapa 1118).
# Só depois do sim do dono, e só o chief roda.
#
#   bash prototipo/prova.sh mac                 a prova inteira: instala, espera o dono, confere e desfaz sozinha
#   bash prototipo/prova.sh windows
#   bash prototipo/prova.sh mac rapida          instala, confere e desfaz logo, sem esperar o dono
#   bash prototipo/prova.sh mac desfazer        só tira tudo; pode ser repetido
#
# Mesmo que este comando morra, a prova se desinstala sozinha 24 horas depois (VALIDADE_S), rodando, ao acordar ou ao entrar.
# Enquanto ela puder estar instalada, existe um arquivo INSTALADA-<máquina>.txt na pasta das saídas, com o comando de desfazer.
#
# LIMITE_MIN (120) é quanto ela espera o dono antes de desfazer; PAUSA (60) são os segundos entre as olhadas.
set -u
AQUI="$(cd "$(dirname "$0")" && pwd -P)"
RAIZ="$(git -C "$AQUI" rev-parse --show-toplevel)"
MAQUINA="${1:-}"; MODO="${2:-inteira}"
case "$MAQUINA:$MODO" in
  mac:inteira|mac:rapida|mac:desfazer|windows:inteira|windows:rapida|windows:desfazer) ;;
  *) echo "uso: bash prototipo/prova.sh mac|windows [rapida|desfazer]" >&2; exit 2 ;;
esac
TODAS="${PROVA_SAIDAS:-$HOME/home-repo/state/crew/pm-wf-ponte-1118/provas}"
SAIDAS="$TODAS/$MAQUINA-$(date +%Y%m%d-%H%M%S)"; INSTALADA="$TODAS/INSTALADA-$MAQUINA.txt"
VALIDADE_S="${VALIDADE_S:-86400}"
mkdir -p "$SAIDAS" || exit 2
export PM_VERIFY_ROOT="$SAIDAS/execucoes"
N=0

no_tempo() { timeout -k 30 "${LIMITE_DO_PASSO:-900}" "$@"; }  # um ssh mudo não segura a prova para sempre
no_mac() {
  local commit
  commit="$(git -C "$RAIZ" -c user.name=prova-da-ponte -c user.email=prova@localhost commit-tree -m "prova da Ponte" "HEAD:prototipo")" || return 2
  no_tempo bash "$RAIZ/.agents/skills/verify-perpetualminer/scripts/no-mac.sh" "ponte-$N-$1" --commit "$commit" -- env PROVA_VALIDADE_S="$VALIDADE_S" bash ponte-mac/roteiro.sh "$1"
}
no_windows() {
  local receber
  receber='$ErrorActionPreference="Stop"; [Console]::OutputEncoding=[Text.Encoding]::UTF8
$d=Join-Path ([IO.Path]::GetTempPath()) ("pm-prova-"+[Guid]::NewGuid().ToString("N")); New-Item -ItemType Directory $d | Out-Null
$r=1; $env:PROVA_VALIDADE_S="'"$VALIDADE_S"'"; $env:PROVA_PROVISORIA_S="'"${PROVISORIA_S:-600}"'"; try { $l=[Console]::In.ReadToEnd().Trim() -split "\s+"
[IO.File]::WriteAllBytes((Join-Path $d "ponte.py"),[Convert]::FromBase64String($l[0])); [IO.File]::WriteAllBytes((Join-Path $d "roteiro.ps1"),[Convert]::FromBase64String($l[1]))
powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $d "roteiro.ps1") '"$1"'; $r=$LASTEXITCODE } finally { Remove-Item -Recurse -Force $d }; exit $r'
  { base64 -w0 "$AQUI/ponte-windows/ponte.py"; echo; base64 -w0 "$AQUI/ponte-windows/roteiro.ps1"; echo; } |
    no_tempo ssh -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=4 "${PM_PC_SSH:-windows-pc}" \
      "powershell -NoProfile -ExecutionPolicy Bypass -EncodedCommand $(printf %s "$receber" | iconv -t UTF-16LE | base64 -w0)" | tr -d '\r'
  return "${PIPESTATUS[1]}"
}
passo() {
  N=$((N + 1)); ULTIMO="$SAIDAS/$(printf %03d "$N")-$1.txt"
  "no_$MAQUINA" "$1" > "$ULTIMO" 2>&1
}
marca() { grep -q "^MARCAS .*$1=1" "$ULTIMO"; }

desfazer() {
  local i
  trap '' INT TERM HUP
  for i in 1 2 3 4 5; do
    passo desfazer
    if grep -q '^SAIU TUDO' "$ULTIMO"; then trap - INT TERM HUP; rm -f "$INSTALADA"; echo "DESFEITA: $(grep '^SAIU TUDO' "$ULTIMO")"; return 0; fi
    echo "tentativa $i de desfazer não terminou; tento de novo em $PAUSA s"; sleep "$PAUSA"
  done
  trap - INT TERM HUP
  echo "ATENÇÃO: A PROVA CONTINUA INSTALADA. Quando a máquina responder, rode: bash $AQUI/prova.sh $MAQUINA desfazer"
  return 1
}
esperar_o_dono() {
  local fim=$(( $(date +%s) + LIMITE_MIN * 60 )) disse=""
  while [ "$(date +%s)" -lt "$fim" ]; do
    passo conferir
    if marca entrou && [ -z "$disse" ]; then echo "$(date +%H:%M) ele saiu e entrou, e a Ponte subiu sozinha"; disse=1; fi
    if marca entrou && { [ "$MAQUINA" = windows ] || marca acordou; }; then return 0; fi
    if ! marca entrou && ! marca acordou; then rm -f "$ULTIMO"; rm -rf "$PM_VERIFY_ROOT/ponte-$N-conferir"; fi
    sleep "$PAUSA"
  done
  echo "O limite de $LIMITE_MIN min acabou"; return 1
}
veredito() {
  local ruim=0 passo_do_anki
  echo; echo "== Resultado"
  cat "$SAIDAS"/*-instalar.txt "$SAIDAS"/*-conferir.txt 2>/dev/null | grep -E '^(1ª subida|derrubada|PONTE|atributos|pythonw|Defender|Controle)' | sort -u
  if [ "$MODO" = inteira ]; then
    grep -qs '^MARCAS .*entrou=1' "$SAIDAS"/*-conferir.txt && echo "Sair e entrar: a Ponte subiu sozinha" || { echo "Sair e entrar: NÃO VISTO"; ruim=1; }
    if [ "$MAQUINA" = mac ]; then grep -qs '^MARCAS .*acordou=1' "$SAIDAS"/*-conferir.txt && echo "Dormir e acordar: a Ponte continuou" || { echo "Dormir e acordar: NÃO VISTO"; ruim=1; }; fi
  fi
  for passo_do_anki in instalar desfazer; do
    grep -hs "^ANKI .* em $passo_do_anki" "$SAIDAS"/*-"$passo_do_anki".txt | tail -1 | grep . || echo "ANKI: sem comparação em $passo_do_anki"
    grep -qs "^ANKI INTOCADO em $passo_do_anki" "$SAIDAS"/*-"$passo_do_anki".txt || ruim=1
  done
  if grep -qs '^PONTE USA O ANKI' "$SAIDAS"/*.txt; then ruim=1; fi
  echo "Tudo o que cada passo escreveu: $SAIDAS"
  return "$ruim"
}

LIMITE_MIN="${LIMITE_MIN:-120}"; PAUSA="${PAUSA:-60}"
if [ "$MODO" = desfazer ]; then desfazer; exit; fi
trap 'echo "INTERROMPIDA: desfazendo"; desfazer; exit 130' INT TERM HUP
echo "Pode haver uma prova instalada ($MAQUINA) desde $(date '+%F %T'). Para tirar: bash $AQUI/prova.sh $MAQUINA desfazer" > "$INSTALADA"
passo instalar
if [ "$MAQUINA" = windows ] && grep -q '^MONTADA' "$ULTIMO"; then passo confirmar; fi  # até aqui ela só valia PROVISORIA_S (600)
if ! grep -q '^INSTALADA' "$ULTIMO"; then
  echo "NÃO INSTALOU:"; cat "$ULTIMO"
  if grep -q 'uma prova instalada' "$ULTIMO"; then exit 1; fi
  desfazer; exit 1
fi
echo "INSTALADA às $(date +%H:%M)."
if [ "$MODO" = rapida ]; then passo conferir
else
  if [ "$MAQUINA" = mac ]; then echo "Agora o dono fotografa o aviso e a lista de Itens de Início, sai da sessão e entra, e depois põe o Mac para dormir por 1 minuto."
  else echo "Agora o dono fotografa a lista de Inicialização, sai da sessão e entra."; fi
  esperar_o_dono
fi
desfazer; SAIU=$?
veredito; BOM=$?
[ "$SAIU" = 0 ] && [ "$BOM" = 0 ]
