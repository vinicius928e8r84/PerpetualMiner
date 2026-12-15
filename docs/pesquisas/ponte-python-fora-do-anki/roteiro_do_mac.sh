#!/bin/bash
# Roteiro do Mac da pesquisa "com que Python a Ponte roda fora do Anki" (ticket 1120).
# Para quem fizer "Tarefa: prova real de uma Ponte mínima no Mac do dono", só pela trava do no-mac.sh.
#
# O que faz (M1 a M5), e o que NÃO faz:
#   - M1 lê o Anki.app e roda o Python que vem nele (só no 26.09.4 em diante) com -B, para não gravar
#     nada dentro do Anki.app, e só sobre uma coleção de rascunho numa pasta temporária. Não abre o Anki.
#   - M2 só lista ~/Library/Application Support/AnkiProgramFiles, se existir.
#   - M3 só roda /usr/bin/python3 se as ferramentas de linha de comando já estiverem instaladas.
#   - M4 baixa o Python da python-build-standalone 3.14.11, as rodas do anki 26.11 e o Pillow 13.0.0,
#     confere o sha256 de cada arquivo e roda a prévia. Nada escuta porta nenhuma (nunca a 8766).
#   - M5 (só com COM_QUARENTENA=1, e só com o dono sabendo, porque pode mostrar um aviso na tela dele)
#     marca uma cópia do Python com a quarentena, como um download do navegador, e tenta rodá-la.
#   - No fim, a pasta de prova sai, e o roteiro confere que saiu. Nada é registrado como LaunchAgent.
#
# Uso: bash roteiro_do_mac.sh        (ou COM_QUARENTENA=1 bash roteiro_do_mac.sh)
# O resultado vai para "${TMPDIR}resultado-1120.txt".
set -u
RAIZ="$HOME/Library/Application Support/PonteProva1120"
LOG="${TMPDIR:-/tmp/}resultado-1120.txt"
if [ -e "$RAIZ" ]; then echo "A pasta $RAIZ já existe; confira o que é antes de rodar."; exit 1; fi
exec > >(tee "$LOG") 2>&1
limpar() {
  echo; echo "=== Limpeza"
  rm -rf "$RAIZ"
  if [ -e "$RAIZ" ]; then echo "A pasta $RAIZ AINDA existe"; else echo "A pasta $RAIZ saiu"; fi
  echo "Nada foi registrado como LaunchAgent; nenhuma porta foi aberta. Resultado em $LOG"
}
trap limpar EXIT

titulo() { echo; echo "=== $1"; }
baixar() {  # url destino sha256
  curl -sSfL --retry 3 --retry-all-errors -A pesquisa -o "$2" "$1" || { echo "falhou o download de $1"; exit 1; }
  tem=$(shasum -a 256 "$2" | cut -d' ' -f1)
  [ "$tem" = "$3" ] || { echo "sha256 diferente em $2: $tem (esperado $3)"; exit 1; }
}
rodar() {  # rótulo python args...
  rotulo=$1; shift
  ini=$(python_relogio)
  "$@"; codigo=$?
  echo "[$rotulo] código de saída $codigo, $(( $(python_relogio) - ini )) ms no total"
}
python_relogio() { perl -MTime::HiRes=time -e 'printf "%d\n", time*1000' 2>/dev/null || echo "$(date +%s)000"; }

titulo "O computador"
sw_vers; echo "arquitetura: $(uname -m); Apple silicon: $(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)"

mkdir -p "$RAIZ/scripts" "$RAIZ/rodas" "$RAIZ/pacotes"
cat > "$RAIZ/scripts/previa_portatil.py" <<'FIM_DA_PREVIA'
"""Experimento: um Python nosso, com a biblioteca `anki` desempacotada numa pasta, desenha a prévia.

Roda igual no Linux, no Mac e no Windows (sem `resource`). Não toca em coleção nenhuma da pessoa:
cria uma coleção de rascunho numa pasta temporária, cria um tipo de nota inventado e desenha um
Cartão efêmero com `new_note` + `ephemeral_card(0).render_output()`, o mesmo caminho de
`complemento/cartoes_do_anki.py`.

Uso: <python> -I previa_portatil.py            (os pacotes já no caminho, pelo ._pth ou pelo venv)
     <python> -I -S previa_portatil.py <pasta>  (acrescenta <pasta> ao sys.path)
"""
import os
import sys
import tempfile
import time

if len(sys.argv) > 1:
    sys.path.append(os.path.abspath(sys.argv[1]))

inicio = time.monotonic()
import sqlite3  # noqa: E402

from anki.collection import Collection  # noqa: E402
import anki.buildinfo  # noqa: E402

importou = time.monotonic() - inicio

with tempfile.TemporaryDirectory() as pasta:
    t0 = time.monotonic()
    colecao = Collection(os.path.join(pasta, "rascunho.anki2"))
    abriu = time.monotonic() - t0
    modelos = colecao.models
    modelo = modelos.new("Tipo de rascunho")
    for nome in ("Frente", "Verso"):
        modelos.add_field(modelo, modelos.new_field(nome))
    molde = modelos.new_template("Cartão 1")
    molde["qfmt"] = "<div class=f>{{Frente}}</div>"
    molde["afmt"] = "{{FrontSide}}<hr id=answer>{{Verso}}"
    modelos.add_template(modelo, molde)
    modelo["css"] = ".f { font-size: 30px; }"
    modelos.add(modelo)
    t1 = time.monotonic()
    nota = colecao.new_note(modelos.by_name("Tipo de rascunho"))
    nota["Frente"] = "uma frase inventada"
    nota["Verso"] = "an invented sentence"
    saida = nota.ephemeral_card(0).render_output()
    desenhou = time.monotonic() - t1
    colecao.close()

print("python", sys.version.split()[0], "em", sys.executable)
print("anki", anki.buildinfo.version, "| sqlite", sqlite3.sqlite_version, "| site carregado:", "site" in sys.modules,
      "| Qt carregado:", any(m.startswith("PyQt") for m in sys.modules))
print("frente:", saida.question_text)
print("verso:", saida.answer_text)
print("tempos (s): importar %.2f, abrir a coleção de rascunho %.2f, desenhar %.3f" % (importou, abriu, desenhou))
FIM_DA_PREVIA
cat > "$RAIZ/scripts/imagem_portatil.py" <<'FIM_DA_IMAGEM'
"""Experimento: a imagem do Cartão pelo Pillow, num Python sem `site` e com os pacotes numa pasta solta.

Gera um PNG com transparência na memória e o converte em JPEG e em PNG com o Pillow, como o
adaptador do Pillow da pesquisa "o que precisa do Anki" (`pillow_fora.py`). Não usa Qt.

Uso: <python> -I -S imagem_portatil.py <pasta com o Pillow aberto>
"""
import io
import sys
import time

sys.path.append(sys.argv[1])
inicio = time.monotonic()
from PIL import Image  # noqa: E402
import PIL  # noqa: E402

importou = time.monotonic() - inicio
origem = Image.new("RGBA", (64, 48), (200, 30, 30, 128))
png = io.BytesIO()
origem.save(png, "PNG")
lida = Image.open(io.BytesIO(png.getvalue()))
jpeg = io.BytesIO()
lida.convert("RGB").save(jpeg, "JPEG", quality=85)
print("python", sys.version.split()[0], "| Pillow", PIL.__version__, "| site carregado:", "site" in sys.modules)
print("PNG -> JPEG:", len(jpeg.getvalue()), "bytes, começa com", jpeg.getvalue()[:3].hex())
print("Qt carregado:", any(m.startswith("PyQt") for m in sys.modules), "| importar: %.2f s" % importou)
FIM_DA_IMAGEM
PREVIA="$RAIZ/scripts/previa_portatil.py"
IMAGEM="$RAIZ/scripts/imagem_portatil.py"

titulo "M1. O Python que vem no Anki.app (só 26.09.4 em diante)"
for APP in /Applications/Anki.app "$HOME/Applications/Anki.app"; do
  [ -d "$APP" ] || { echo "$APP: não existe"; continue; }
  echo "$APP: versão $(defaults read "$APP/Contents/Info" CFBundleShortVersionString 2>/dev/null)"
  ls -d "$APP"/Contents/Frameworks/Python.framework/Versions/*/bin/* 2>/dev/null || echo "  sem bin/ no Python.framework"
  PYANKI=$(ls "$APP"/Contents/Frameworks/Python.framework/Versions/3.*/bin/python3.[0-9]* 2>/dev/null | grep -v -E 'intel64|config' | head -1)
  if [ -n "$PYANKI" ]; then
    codesign -dv "$PYANKI" 2>&1 | grep -E "Identifier|TeamIdentifier|Authority=Developer|flags"
    rodar "Python do Anki, versão" "$PYANKI" -B -I -S -c 'import sys; print(sys.version); print("sys.executable", sys.executable)'
    rodar "Python do Anki, prévia com app_packages" "$PYANKI" -B -I -S "$PREVIA" "$APP/Contents/Resources/app_packages"
  fi
done

titulo "M2. A sobra do lançador 25.07 a 25.09 (só leitura)"
APF="$HOME/Library/Application Support/AnkiProgramFiles"
if [ -d "$APF" ]; then
  ls -la "$APF"; ls -la "$APF/.venv/bin" 2>/dev/null | grep -i python; ls "$APF/python" 2>/dev/null
else echo "$APF: não existe"; fi

titulo "M3. /usr/bin/python3"
if xcode-select -p >/dev/null 2>&1; then
  echo "ferramentas de linha de comando em $(xcode-select -p)"
  rodar "/usr/bin/python3" /usr/bin/python3 -I -c 'import sys, sqlite3; print(sys.version, "| sqlite", sqlite3.sqlite_version)'
else
  echo "sem as ferramentas de linha de comando: /usr/bin/python3 NÃO foi rodado"
fi

titulo "M4. O Python da python-build-standalone 3.14.11, numa pasta do usuário"
if [ "$(uname -m)" = arm64 ]; then
  PBS_URL='https://github.com/astral-sh/python-build-standalone/releases/download/20261211/cpython-3.14.11%2B20261211-aarch64-apple-darwin-install_only_stripped.tar.gz'; PBS_SHA='fc033ff8bcac2d58601590d86883d681631f3482132c143672e7fc3179954c47'
  RODAS='PySocks-1.7.1-py3-none-any.whl https://files.pythonhosted.org/packages/8d/59/b4572118e098ac8e46e399a1dd0f2d85403ce8bbaad9ec79373ed6badaf9/PySocks-1.7.1-py3-none-any.whl 2725bd0a9925919b9b51739eea5f9e2bae91e83288108a9ad338b2e3a4435ee5
anki-26.11-cp310-abi3-macosx_12_0_arm64.whl https://files.pythonhosted.org/packages/8e/91/415449eb201394ed7b2e70b39193cdaae6f89ec6116443e5a0c220e34ea8/anki-26.11-cp310-abi3-macosx_12_0_arm64.whl c3024fe2eaad82f78b9b7be3a45e5784662d945355ba5ace26b7b73042a3b8e2
certifi-2026.11.20-py3-none-any.whl https://files.pythonhosted.org/packages/6d/39/5eec3296860b94ac20bb8ed807725b88f6adfab3f343df592afd975f5f86/certifi-2026.11.20-py3-none-any.whl 7422df25243767b9877031a2248cb14d09ddac9beee846f4cef3d5c9191d488f
charset_normalizer-3.5.3-cp314-cp314-macosx_10_15_universal2.whl https://files.pythonhosted.org/packages/de/f4/8a4dd59b77e505ce3fbfd27bf3cafedf27ef946bfd6b4c074f0d4a705fc9/charset_normalizer-3.5.3-cp314-cp314-macosx_10_15_universal2.whl 8231365b03b702b516aad35c9515694177ac31c9dc6240326f07308a4c45c708
decorator-5.3.2-py3-none-any.whl https://files.pythonhosted.org/packages/c0/bb/03ad4489fe19a410fe0065bbfb5424d28455eac9115e9cee7a56b6b1ec37/decorator-5.3.2-py3-none-any.whl d3fb2a434ac31e231d14175ecbda823d83f26b7e45270cd7cd4d0350264b79e2
distro-1.9.0-py3-none-any.whl https://files.pythonhosted.org/packages/12/b3/231ffd4ab1fc9d679809f356cebee130ac7daa00d6d6f3206dd4fd137e9e/distro-1.9.0-py3-none-any.whl 7bffd925d65168f85027d8da9af6bddab658135b840670a223589bc0c8ef02b2
idna-3.22-py3-none-any.whl https://files.pythonhosted.org/packages/30/a7/caf58945e4b58d65a2e1600a58874c054186ed409c4ea39de423a0862dcb/idna-3.22-py3-none-any.whl 31a31af1332d71003834bba75d6ace36b5c68932a27e803d745d3fb0e78988e4
markdown-3.11.4-py3-none-any.whl https://files.pythonhosted.org/packages/61/54/188fcc228c71a4ae33244008af08c2e7b1945b657390f56d82dfbe4059f0/markdown-3.11.4-py3-none-any.whl 2e30b19cead1968f391206e184ca67dfe6805c2eb8f383fb07b4dc90f8288075
orjson-3.13.0-cp314-cp314-macosx_10_15_x86_64.macosx_11_0_arm64.macosx_10_15_universal2.whl https://files.pythonhosted.org/packages/f0/10/98b5a3cdc086abf78d8cd20bb0cba124485d4b6a745722197bd209d967a5/orjson-3.13.0-cp314-cp314-macosx_10_15_x86_64.macosx_11_0_arm64.macosx_10_15_universal2.whl a7bfc7db961c7d96cb75889dc6a1e4ae1e91d87ee61da564f582bd742b8dfeef
protobuf-7.37.0-cp310-abi3-macosx_10_9_universal2.whl https://files.pythonhosted.org/packages/53/e5/f82eb3a0ea14f7894eaa586320f3b62765365c2b49de1669836f2bc1f697/protobuf-7.37.0-cp310-abi3-macosx_10_9_universal2.whl 707d3e47a92fa0756dba406fef964afd19b43983dbeb95fda408c9915b78cd18
requests-2.34.2-py3-none-any.whl https://files.pythonhosted.org/packages/a0/f4/c67b0b3f1b9245e8d266f0f112c500d50e5b4e83cb6f3b71b6528104182a/requests-2.34.2-py3-none-any.whl 2a0d60c172f83ac6ab31e4554906c0f3b3588d37b5cb939b1c061f4907e278e0
typing_extensions-4.16.0-py3-none-any.whl https://files.pythonhosted.org/packages/49/d3/b8441a820a491ddfc024b0b0cf0393375b75ea13866d9c66727e54c2fc80/typing_extensions-4.16.0-py3-none-any.whl 481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8
urllib3-2.8.0-py3-none-any.whl https://files.pythonhosted.org/packages/92/9d/c4e665119135114480843e7ab388fa94d8480650450e6f8e26b70d323a4c/urllib3-2.8.0-py3-none-any.whl 0cf3cae568d36aa9576b28dfb35f11328f1cb974ca7647d9475ebb86c75ac6e3
pillow-13.0.0-cp314-cp314-macosx_11_0_arm64.whl https://files.pythonhosted.org/packages/b5/f4/0bf6f1ac9ba7ee2ffe9914aeb410a1035a0c1a3c42f122388d7fc950bc4b/pillow-13.0.0-cp314-cp314-macosx_11_0_arm64.whl d9b0a2bee3f3e03e9f29057aedb807dbf1e1d96ee1b9d0f422d9db6c8583271d'
else
  PBS_URL='https://github.com/astral-sh/python-build-standalone/releases/download/20261211/cpython-3.14.11%2B20261211-x86_64-apple-darwin-install_only_stripped.tar.gz'; PBS_SHA='5b311f2a30a753001da0a43c004c54e11045fc94784a92cc2eb71c4b432d4ee7'
  RODAS='PySocks-1.7.1-py3-none-any.whl https://files.pythonhosted.org/packages/8d/59/b4572118e098ac8e46e399a1dd0f2d85403ce8bbaad9ec79373ed6badaf9/PySocks-1.7.1-py3-none-any.whl 2725bd0a9925919b9b51739eea5f9e2bae91e83288108a9ad338b2e3a4435ee5
anki-26.11-cp310-abi3-macosx_12_0_x86_64.whl https://files.pythonhosted.org/packages/6a/23/9626a2f9dc840a1f5e931493de5d9cb3601dd62b6a1433328662a49ba616/anki-26.11-cp310-abi3-macosx_12_0_x86_64.whl 2c49e8972616063562da0530b6814d6bcab3638c52f703a3657eb51f2c480f1c
certifi-2026.11.20-py3-none-any.whl https://files.pythonhosted.org/packages/6d/39/5eec3296860b94ac20bb8ed807725b88f6adfab3f343df592afd975f5f86/certifi-2026.11.20-py3-none-any.whl 7422df25243767b9877031a2248cb14d09ddac9beee846f4cef3d5c9191d488f
charset_normalizer-3.5.3-cp314-cp314-macosx_10_15_universal2.whl https://files.pythonhosted.org/packages/de/f4/8a4dd59b77e505ce3fbfd27bf3cafedf27ef946bfd6b4c074f0d4a705fc9/charset_normalizer-3.5.3-cp314-cp314-macosx_10_15_universal2.whl 8231365b03b702b516aad35c9515694177ac31c9dc6240326f07308a4c45c708
decorator-5.3.2-py3-none-any.whl https://files.pythonhosted.org/packages/c0/bb/03ad4489fe19a410fe0065bbfb5424d28455eac9115e9cee7a56b6b1ec37/decorator-5.3.2-py3-none-any.whl d3fb2a434ac31e231d14175ecbda823d83f26b7e45270cd7cd4d0350264b79e2
distro-1.9.0-py3-none-any.whl https://files.pythonhosted.org/packages/12/b3/231ffd4ab1fc9d679809f356cebee130ac7daa00d6d6f3206dd4fd137e9e/distro-1.9.0-py3-none-any.whl 7bffd925d65168f85027d8da9af6bddab658135b840670a223589bc0c8ef02b2
idna-3.22-py3-none-any.whl https://files.pythonhosted.org/packages/30/a7/caf58945e4b58d65a2e1600a58874c054186ed409c4ea39de423a0862dcb/idna-3.22-py3-none-any.whl 31a31af1332d71003834bba75d6ace36b5c68932a27e803d745d3fb0e78988e4
markdown-3.11.4-py3-none-any.whl https://files.pythonhosted.org/packages/61/54/188fcc228c71a4ae33244008af08c2e7b1945b657390f56d82dfbe4059f0/markdown-3.11.4-py3-none-any.whl 2e30b19cead1968f391206e184ca67dfe6805c2eb8f383fb07b4dc90f8288075
orjson-3.13.0-cp314-cp314-macosx_10_15_x86_64.macosx_11_0_arm64.macosx_10_15_universal2.whl https://files.pythonhosted.org/packages/f0/10/98b5a3cdc086abf78d8cd20bb0cba124485d4b6a745722197bd209d967a5/orjson-3.13.0-cp314-cp314-macosx_10_15_x86_64.macosx_11_0_arm64.macosx_10_15_universal2.whl a7bfc7db961c7d96cb75889dc6a1e4ae1e91d87ee61da564f582bd742b8dfeef
protobuf-7.37.0-cp310-abi3-macosx_10_9_universal2.whl https://files.pythonhosted.org/packages/53/e5/f82eb3a0ea14f7894eaa586320f3b62765365c2b49de1669836f2bc1f697/protobuf-7.37.0-cp310-abi3-macosx_10_9_universal2.whl 707d3e47a92fa0756dba406fef964afd19b43983dbeb95fda408c9915b78cd18
requests-2.34.2-py3-none-any.whl https://files.pythonhosted.org/packages/a0/f4/c67b0b3f1b9245e8d266f0f112c500d50e5b4e83cb6f3b71b6528104182a/requests-2.34.2-py3-none-any.whl 2a0d60c172f83ac6ab31e4554906c0f3b3588d37b5cb939b1c061f4907e278e0
typing_extensions-4.16.0-py3-none-any.whl https://files.pythonhosted.org/packages/49/d3/b8441a820a491ddfc024b0b0cf0393375b75ea13866d9c66727e54c2fc80/typing_extensions-4.16.0-py3-none-any.whl 481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8
urllib3-2.8.0-py3-none-any.whl https://files.pythonhosted.org/packages/92/9d/c4e665119135114480843e7ab388fa94d8480650450e6f8e26b70d323a4c/urllib3-2.8.0-py3-none-any.whl 0cf3cae568d36aa9576b28dfb35f11328f1cb974ca7647d9475ebb86c75ac6e3
pillow-13.0.0-cp314-cp314-macosx_10_15_x86_64.whl https://files.pythonhosted.org/packages/84/a1/be060135d85187b25fa8b2573786c0e45c62ae27527fff5257675eb97f4a/pillow-13.0.0-cp314-cp314-macosx_10_15_x86_64.whl 49c12af515073e9bf511e4ef736743bf70d531a643668722279314b937742ba4'
fi
while read -r nome url sha; do
  baixar "$url" "$RAIZ/rodas/$nome" "$sha" && unzip -q -o "$RAIZ/rodas/$nome" -d "$RAIZ/pacotes"
done <<< "$RODAS"
echo "$(ls "$RAIZ/rodas" | wc -l | tr -d ' ') rodas conferidas e abertas"
baixar "$PBS_URL" "$RAIZ/pbs.tar.gz" "$PBS_SHA"
mkdir -p "$RAIZ/pbs" && tar -xzf "$RAIZ/pbs.tar.gz" -C "$RAIZ/pbs"
PY="$RAIZ/pbs/python/bin/python3.14"
echo "atributos estendidos do python3.14:"; xattr -l "$PY" || true
codesign -dv "$PY" 2>&1 | grep -E "Identifier|TeamIdentifier|Signature|flags"
rodar "PBS, prévia, 1ª vez" "$PY" -I -S "$PREVIA" "$RAIZ/pacotes"
rodar "PBS, prévia, 2ª vez" "$PY" -I -S "$PREVIA" "$RAIZ/pacotes"
rodar "PBS, imagem pelo Pillow" "$PY" -I -S "$IMAGEM" "$RAIZ/pacotes"

titulo "M5. A mesma PBS com a quarentena de um download do navegador"
if [ "${COM_QUARENTENA:-0}" = 1 ]; then
  cp -R "$RAIZ/pbs" "$RAIZ/pbs-quarentena"
  Q="$RAIZ/pbs-quarentena/python/bin/python3.14"
  xattr -w com.apple.quarantine "0081;$(printf '%x' "$(date +%s)");Safari;" "$Q"
  xattr -p com.apple.quarantine "$Q"
  rodar "PBS em quarentena" "$Q" -I -S -c 'print("rodou")'
  echo "Anote (com captura) o que apareceu na tela do dono."
else
  echo "pulado (rode com COM_QUARENTENA=1, só com o dono sabendo)"
fi

