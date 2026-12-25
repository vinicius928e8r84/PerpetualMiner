#!/bin/bash
# PROTÓTIPO: prova real de uma Ponte mínima no Mac do dono (ticket 1132 do mapa 1118).
# Só roda pelo no-mac.sh, e só depois de o chief combinar com o dono: ver LEIA-ME.md.
#
# Quem chama é o ../prova.sh, que faz os três passos com um comando só.
# Uso: bash roteiro.sh instalar | conferir | desfazer
#   instalar  copia a Ponte e um Python próprio para uma pasta da prova, registra o LaunchAgent e mede.
#             O macOS deve mostrar um aviso na tela do dono neste passo.
#   conferir  só lê: a Ponte responde? quando subiu, comparado com a entrada na sessão? acordou do sono?
#   desfazer  tira o LaunchAgent e a pasta, e confere que saíram. Pode ser repetido.
#
# Nunca a porta 8766, nunca o Anki nem os dados do dono, nunca sudo.
set -u
ROTULO="com.perpetualminer.prova-1132"
RAIZ="$HOME/Library/Application Support/PerpetualMiner Prova 1132"
PLIST="$HOME/Library/LaunchAgents/$ROTULO.plist"
NOME="PerpetualMiner Prova"
PORTA=18732
DOMINIO="gui/$(id -u)"
VALIDADE_S="${PROVA_VALIDADE_S:-86400}"  # depois disto a própria Ponte se desinstala
AQUI="$(cd "$(dirname "$0")" && pwd -P)"
PBS=https://github.com/astral-sh/python-build-standalone/releases/download/20261211/cpython-3.14.11%2B20261211
if [ "$(uname -m)" = arm64 ]; then
  URL="$PBS-aarch64-apple-darwin-install_only_stripped.tar.gz"; SHA=fc033ff8bcac2d58601590d86883d681631f3482132c143672e7fc3179954c47
else
  URL="$PBS-x86_64-apple-darwin-install_only_stripped.tar.gz"; SHA=5b311f2a30a753001da0a43c004c54e11045fc94784a92cc2eb71c4b432d4ee7
fi

agora_ms() { perl -MTime::HiRes=time -e 'printf "%d\n", time*1000'; }
saude() { curl -s -m 2 "http://127.0.0.1:$PORTA/health"; }
porta_ocupada() { lsof -nP -iTCP:"$PORTA" -sTCP:LISTEN >/dev/null 2>&1; }
registrado() { launchctl print "$DOMINIO/$ROTULO" >/dev/null 2>&1; }
pid_da_ponte() { saude | sed -n 's/.*"pid": \([0-9]*\).*/\1/p'; }
esperar_a_saude() {  # rótulo, início em ms, pid que não vale (o da Ponte derrubada)
  local pid
  for _ in $(seq 1 300); do
    pid="$(pid_da_ponte)"
    if [ -n "$pid" ] && [ "$pid" != "${3:-}" ]; then echo "$1: respondeu em $(( $(agora_ms) - $2 )) ms (pid $pid)"; return 0; fi
    sleep 0.1
  done
  echo "$1: NÃO respondeu em 30 s"; return 1
}

impressao_do_anki() {  # só nome, tamanho e data dos arquivos: nunca abre nem lê um arquivo do Anki
  perl -MFile::Find -MDigest::SHA=sha256_hex -e '
    my @l; my @p = grep { -d } @ARGV;
    find({ no_chdir => 1, wanted => sub { my @s = lstat($_); push @l, join("|", $_, @s[1,2,7,9]) if @s } }, @p) if @p;
    printf "%d arquivos, %s\n", scalar(@l), substr(sha256_hex(join("\n", sort @l)), 0, 16)' \
    "$HOME/Library/Application Support/Anki2" "$HOME/Library/Application Support/AnkiProgramFiles"
}
processo_do_anki() {
  local p; p="$(pgrep -x -i anki | sort -n | head -1)"
  if [ -n "$p" ]; then echo "aberto, pid $p, desde $(ps -o lstart= -p "$p")"; else echo "fechado"; fi
}
dono_da_8766() { lsof -nP -iTCP:8766 -sTCP:LISTEN -t 2>/dev/null | sort -n | tr '\n' ' '; }
fotografar_o_anki() {
  local um; ARQUIVOS_ANTES="$(impressao_do_anki)"; sleep 2; um="$(impressao_do_anki)"
  QUIETO=1; [ "$um" = "$ARQUIVOS_ANTES" ] || QUIETO=0
  ARQUIVOS_ANTES="$um"; PROCESSO_ANTES="$(processo_do_anki)"; PORTA_ANTES="$(dono_da_8766)"
}
comparar_o_anki() {
  local arquivos processo porta
  arquivos="$(impressao_do_anki)"; processo="$(processo_do_anki)"; porta="$(dono_da_8766)"
  echo "ANKI, arquivos: antes [$ARQUIVOS_ANTES] depois [$arquivos]"
  echo "ANKI, programa: antes [$PROCESSO_ANTES] depois [$processo]"
  echo "ANKI, porta 8766: antes [$PORTA_ANTES] depois [$porta]"
  if [ "$arquivos|$processo|$porta" = "$ARQUIVOS_ANTES|$PROCESSO_ANTES|$PORTA_ANTES" ]; then echo "ANKI INTOCADO em $1"
  elif [ "$QUIETO" = 0 ] || [ "$PROCESSO_ANTES" != fechado ] || [ "$processo" != fechado ]; then echo "ANKI EM USO em $1: a comparação não prova nada"
  else echo "ANKI MUDOU em $1"; fi
}
o_que_a_ponte_usa() {
  local pid abertos
  pid="$(pid_da_ponte)"; abertos="$(lsof -nP -a -p "$pid" 2>/dev/null)"
  if [ -z "$abertos" ]; then echo "PONTE: não deu para ver o que ela usa"; return; fi
  if echo "$abertos" | grep -q -e Anki2 -e AnkiProgramFiles -e 'Anki\.app'; then echo "PONTE USA O ANKI"; else echo "PONTE LONGE DO ANKI: nenhum arquivo dele aberto por ela"; fi
  echo "PONTE, rede: $(echo "$abertos" | awk '/TCP|UDP/ {print $(NF-1), $NF}' | sort -u | tr '\n' ';')"
}

instalar() {
  if [ -e "$RAIZ" ] || [ -e "$PLIST" ] || registrado; then echo "Já há uma prova instalada. Rode desfazer antes."; exit 1; fi
  if porta_ocupada; then echo "A porta $PORTA já está em uso por outro programa. Nada foi feito."; exit 1; fi
  echo "macOS $(sw_vers -productVersion), $(uname -m)"
  if pgrep -x -i anki >/dev/null; then echo "Anki: ABERTO (a prova não o toca)"; else echo "Anki: fechado"; fi
  fotografar_o_anki
  # Quem interrompe pode matar tudo em 1 s, e na queda do ssh não há mais para quem escrever: tira primeiro, calado.
  trap 'exec >/dev/null 2>&1; tirar; exit 1' INT TERM HUP PIPE
  if montar && registrar && medir; then
    pgrep -x -u "$(id -u)" Dock | head -1 > "$RAIZ/dock"
    o_que_a_ponte_usa
    comparar_o_anki instalar
    if ! echo "INSTALADA. Ela fica de pé até o desfazer, ou se desinstala sozinha em $VALIDADE_S s."; then exec >/dev/null 2>&1; tirar; exit 1; fi
    trap - INT TERM HUP PIPE
  else
    echo "PAROU NO MEIO: desfazendo"; desfazer; exit 1
  fi
}

montar() {
  mkdir -p "$RAIZ" "$HOME/Library/LaunchAgents" &&
  curl -sSfL --retry 3 -o "$RAIZ/python.tar.gz" "$URL" || return 1
  if [ "$(shasum -a 256 "$RAIZ/python.tar.gz" | cut -d' ' -f1)" != "$SHA" ]; then echo "o Python baixado não confere (sha256)"; return 1; fi
  tar -xzf "$RAIZ/python.tar.gz" -C "$RAIZ" &&
  rm "$RAIZ/python.tar.gz" &&
  mv "$RAIZ/python/bin/python3.14" "$RAIZ/python/bin/$NOME" &&
  cp "$AQUI/ponte.py" "$RAIZ/ponte.py" || return 1
  echo "atributos do executável (não pode haver com.apple.quarantine): [$(xattr "$RAIZ/python/bin/$NOME" | tr '\n' ' ')]"
  codesign -dv "$RAIZ/python/bin/$NOME" 2>&1 | grep -E 'Identifier|Signature'
  return 0
}

registrar() {
  cat > "$PLIST" <<FIM
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$ROTULO</string>
  <key>ProgramArguments</key><array>
    <string>$RAIZ/python/bin/$NOME</string>
    <string>-I</string><string>-S</string>
    <string>$RAIZ/ponte.py</string><string>$RAIZ</string><string>$PORTA</string><string>$(( $(date +%s) + VALIDADE_S ))</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>StandardErrorPath</key><string>$RAIZ/erros.log</string>
</dict></plist>
FIM
  plutil -lint "$PLIST" || return 1
  INICIO=$(agora_ms)
  echo "registrando o LaunchAgent às $(date '+%H:%M:%S') (é agora que o aviso do macOS deve aparecer)"
  launchctl bootstrap "$DOMINIO" "$PLIST"
}

medir() {
  local velho
  esperar_a_saude "1ª subida" "$INICIO" || return 1
  velho="$(pid_da_ponte)"
  INICIO=$(agora_ms)
  kill -9 "$velho" || return 1
  esperar_a_saude "derrubada de propósito, o macOS a religa" "$INICIO" "$velho"
}

conferir() {
  local dock
  echo "agora: $(date '+%Y-%m-%d %H:%M:%S'); ligado desde: $(sysctl -n kern.boottime 2>/dev/null)"
  dock="$(pgrep -x -u "$(id -u)" Dock | head -1)"
  if [ -n "$dock" ]; then echo "entrada na sessão (início do Dock): $(ps -o lstart= -p "$dock")"; fi
  if pgrep -x -i anki >/dev/null; then echo "Anki: ABERTO"; else echo "Anki: fechado"; fi
  echo "resposta do /health: [$(saude)]"
  launchctl print "$DOMINIO/$ROTULO" 2>/dev/null | grep -E '^[[:space:]]*(state|pid|runs|last exit code) =' || echo "o LaunchAgent NÃO está registrado"
  echo "--- ponte.log"; cat "$RAIZ/ponte.log" 2>/dev/null || echo "(não existe)"
  echo "--- erros.log"; cat "$RAIZ/erros.log" 2>/dev/null || echo "(não existe)"
  local entrou=0 acordou=0
  if [ -n "$dock" ] && [ "$dock" != "$(cat "$RAIZ/dock" 2>/dev/null)" ] && [ "$(grep -c '"fato": "subiu"' "$RAIZ/ponte.log" 2>/dev/null)" -ge 3 ]; then entrou=1; fi
  if grep -q '"fato": "acordou"' "$RAIZ/ponte.log" 2>/dev/null; then acordou=1; fi
  [ -n "$(pid_da_ponte)" ] || { echo "MARCAS saude=0 entrou=$entrou acordou=$acordou"; return 1; }
  echo "MARCAS saude=1 entrou=$entrou acordou=$acordou"
}

tirar() {  # não depende de ninguém estar ouvindo: a queda do ssh não a para no meio
  trap '' INT TERM HUP PIPE
  local execucao="${AQUI%/repo/*}" velha
  launchctl bootout "$DOMINIO/$ROTULO" 2>/dev/null
  rm -f "$PLIST"
  for _ in $(seq 1 50); do registrado || porta_ocupada || break; sleep 0.2; done
  rm -rf "$RAIZ"
  case "$(basename "$execucao")" in pm-ponte-*)  # pastas de passos que caíram no meio; a deste passo quem tira é o no-mac.sh
    for velha in "$(dirname "$execucao")"/pm-ponte-*-??????; do
      if [ -d "$velha" ] && [ -O "$velha" ] && [ ! -L "$velha" ] && [ "$velha" != "$execucao" ]; then rm -rf "$velha"; fi
    done ;;
  esac
}

desfazer() {
  trap '' INT TERM HUP PIPE
  fotografar_o_anki
  echo "--- ponte.log, antes de apagar"; cat "$RAIZ/ponte.log" 2>/dev/null || echo "(não existe)"
  tirar
  local sobrou=0
  if registrado; then echo "SOBROU: o registro do LaunchAgent"; sobrou=1; fi
  if [ -e "$PLIST" ]; then echo "SOBROU: $PLIST"; sobrou=1; fi
  if [ -e "$RAIZ" ]; then echo "SOBROU: $RAIZ"; sobrou=1; fi
  if porta_ocupada; then echo "SOBROU: alguém ainda escuta na $PORTA"; sobrou=1; fi
  comparar_o_anki desfazer
  [ "$sobrou" = 0 ] && echo "SAIU TUDO: o registro, o arquivo do LaunchAgent, a pasta e a porta"
  return "$sobrou"
}

case "${1:-}" in
  instalar|conferir|desfazer) "$1" ;;
  *) echo "uso: bash roteiro.sh instalar | conferir | desfazer" >&2; exit 2 ;;
esac
