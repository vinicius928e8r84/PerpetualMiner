# Roteiro do Windows da pesquisa "com que Python a Ponte roda fora do Anki" (ticket 1120).
# Quem roda: o chief, no PC Windows do dono. Nenhum worker roda isto.
#
# O que faz (W1 a W5), e o que NÃO faz:
#   - W1 e W2 só leem: onde o Anki está, se há python*.exe nele, se há AnkiProgramFiles, e o que
#     "python" quer dizer no PATH. Não abre o Anki, não roda nada do Anki, não toca nos dados do dono.
#   - W3 e W4 baixam dois Pythons (python.org embeddable 3.14.11 e PBS 3.14.11), as rodas da
#     biblioteca anki 26.11 e o Pillow 13.0.0, conferem o sha256 de cada arquivo, e rodam a prévia
#     numa coleção de rascunho numa pasta temporária. Nada escuta porta nenhuma (nunca a 8766).
#   - W5 apaga a pasta de prova e confere que ela saiu. Nada é registrado para subir com o Windows.
#
# Como rodar (PowerShell comum, sem administrador):
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\roteiro_do_windows.ps1
# O resultado vai para %TEMP%\resultado-1120.txt; cole o arquivo inteiro no ticket.
# Leva uns minutos (baixa cerca de 61 MB).

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$raiz = Join-Path $env:LOCALAPPDATA 'PonteProva1120'
$log = Join-Path $env:TEMP 'resultado-1120.txt'
if (Test-Path $raiz) { throw "A pasta $raiz já existe; apague-a (ou confira o que é) antes de rodar." }
Start-Transcript -Path $log -Force | Out-Null

function Titulo($texto) { Write-Output ''; Write-Output "=== $texto" }

function Baixar($url, $destino, $sha) {
    for ($tentativa = 1; $tentativa -le 3; $tentativa++) {
        try { Invoke-WebRequest -UseBasicParsing -UserAgent 'pesquisa' -Uri $url -OutFile $destino; break }
        catch { if ($tentativa -eq 3) { throw } else { Start-Sleep -Seconds 5 } }
    }
    $tem = (Get-FileHash -Algorithm SHA256 $destino).Hash.ToLower()
    if ($tem -ne $sha) { throw "sha256 diferente em $destino : $tem (esperado $sha)" }
}

function Abrir-Zip($zip, $pasta) {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $pasta)
}

function Assinatura($arquivo) {
    $a = Get-AuthenticodeSignature $arquivo
    $quem = if ($a.SignerCertificate) { $a.SignerCertificate.Subject } else { '(ninguém)' }
    Write-Output ("{0}: status {1}; assinante {2}" -f (Split-Path $arquivo -Leaf), $a.Status, $quem)
    $zona = Get-Item $arquivo -Stream Zone.Identifier -ErrorAction SilentlyContinue
    Write-Output ("  marca da internet (Zone.Identifier): {0}" -f ($(if ($zona) { 'sim' } else { 'não' })))
}

function Rodar($py, $argumentos, $rotulo) {
    $ErrorActionPreference = 'Continue'
    $relogio = [Diagnostics.Stopwatch]::StartNew()
    $saida = & $py @argumentos 2>&1 | Out-String
    $relogio.Stop()
    Write-Output ("[{0}] código de saída {1}, {2:N2} s no total" -f $rotulo, $LASTEXITCODE, $relogio.Elapsed.TotalSeconds)
    Write-Output $saida.TrimEnd()
}

function Defender() {
    try {
        $s = Get-MpComputerStatus
        Write-Output ("Defender: modo {0}; proteção em tempo real {1}" -f $s.AMRunningMode, $s.RealTimeProtectionEnabled)
    } catch { Write-Output "Defender: Get-MpComputerStatus falhou ($($_.Exception.Message))" }
    try {
        $achados = Get-MpThreatDetection | Where-Object { $_.InitialDetectionTime -gt $script:inicio }
        if ($achados) { $achados | Format-List ThreatID, InitialDetectionTime, Resources, ActionSuccess | Out-String | Write-Output }
        else { Write-Output 'Defender: nenhuma detecção desde o começo do roteiro' }
    } catch { Write-Output "Defender: Get-MpThreatDetection falhou ($($_.Exception.Message)); anote se precisou de administrador" }
}

function Integridade() {
    # Bloqueios do Controle Inteligente de Aplicativos (3077) e o que seria bloqueado em auditoria (3076).
    try {
        $ev = Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; StartTime = $script:inicio; Id = 3076, 3077 } -ErrorAction Stop
        $ev | Format-List TimeCreated, Id, Message | Out-String | Write-Output
    } catch { Write-Output "CodeIntegrity 3076/3077 desde o começo: $($_.Exception.Message)" }
}

$script:inicio = Get-Date
Titulo 'O computador'
$so = Get-CimInstance Win32_OperatingSystem
Write-Output ("Windows {0} (build {1}), {2}, arquitetura do processador {3}" -f $so.Caption, $so.BuildNumber, $so.OSArchitecture, $env:PROCESSOR_ARCHITECTURE)
Write-Output ("UCRT (ucrtbase.dll em System32): {0}" -f (Test-Path (Join-Path $env:SystemRoot 'System32\ucrtbase.dll')))
$ci = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue
Write-Output ("Controle Inteligente de Aplicativos: '{0}' (0 desligado, 1 bloqueando, 2 avaliação, vazio = não achado)" -f $ci.VerifiedAndReputablePolicyState)
Write-Output ("Administrador nesta janela: {0} (o esperado é False)" -f ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator))

Titulo 'W1. Onde está o Anki, e se ele traz python*.exe (só leitura)'
$pastas = @((Join-Path $env:LOCALAPPDATA 'Programs\Anki'), (Join-Path $env:ProgramFiles 'Anki'))
try { $reg = (Get-ItemProperty 'HKCU:\Software\Anki' -ErrorAction Stop).Install_Dir64; if ($reg) { $pastas += $reg; Write-Output "HKCU\Software\Anki Install_Dir64 = $reg" } } catch { Write-Output 'HKCU\Software\Anki Install_Dir64: não existe' }
foreach ($p in ($pastas | Select-Object -Unique)) {
    if (-not (Test-Path $p)) { Write-Output "$p : não existe"; continue }
    $exe = Get-ChildItem $p -Filter 'anki.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
    $versao = if ($exe) { $exe.VersionInfo.ProductVersion } else { '(sem anki.exe)' }
    Write-Output "$p : existe; anki.exe versão $versao"
    $pythons = Get-ChildItem $p -Recurse -Depth 3 -Include 'python*.exe', 'python*._pth' -ErrorAction SilentlyContinue
    if ($pythons) { $pythons | ForEach-Object { Write-Output ("  {0} ({1} B)" -f $_.FullName.Substring($p.Length), $_.Length) } }
    else { Write-Output '  nenhum python*.exe nem python*._pth até 3 níveis' }
    $rs = Join-Path $p 'app_packages\anki\_rsbridge.pyd'
    if (Test-Path $rs) { Assinatura $rs }
}
$apf = Join-Path $env:LOCALAPPDATA 'AnkiProgramFiles'
if (Test-Path $apf) {
    Write-Output "$apf : existe (sobra do lançador 25.07 a 25.09)"
    Get-ChildItem $apf -Force | ForEach-Object { Write-Output ("  {0}" -f $_.Name) }
    Get-ChildItem (Join-Path $apf '.venv\Scripts') -Filter 'python*.exe' -ErrorAction SilentlyContinue | ForEach-Object { Write-Output ("  .venv\Scripts\{0} ({1} B)" -f $_.Name, $_.Length) }
    Get-ChildItem (Join-Path $apf 'python') -Directory -ErrorAction SilentlyContinue | ForEach-Object { Write-Output ("  python\{0}" -f $_.Name) }
} else { Write-Output "$apf : não existe" }

Titulo 'W2. O Python do sistema (só leitura; nada é executado)'
foreach ($nome in 'python', 'python3', 'py', 'pythonw') {
    $achados = Get-Command $nome -All -ErrorAction SilentlyContinue
    if (-not $achados) { Write-Output "$nome : não está no PATH"; continue }
    foreach ($c in $achados) {
        $item = Get-Item $c.Source -ErrorAction SilentlyContinue
        $atalho = if ($item -and ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { 'é um apelido (reparse point)' } else { 'arquivo comum' }
        Write-Output ("{0} : {1} ({2})" -f $nome, $c.Source, $atalho)
    }
}

New-Item -ItemType Directory -Path $raiz | Out-Null
try {
$scripts = (New-Item -ItemType Directory -Path (Join-Path $raiz 'scripts')).FullName
$previa = Join-Path $scripts 'previa_portatil.py'
$imagem = Join-Path $scripts 'imagem_portatil.py'
[IO.File]::WriteAllText($previa, @'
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
'@)
[IO.File]::WriteAllText($imagem, @'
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
'@)

Titulo 'As rodas (anki 26.11 para Python 3.14, Windows x64, e o Pillow 13.0.0), com sha256 do PyPI'
if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw 'Este roteiro só traz as listas do Windows x64. Anote a arquitetura no ticket.' }
$rodas = @(
    @('PySocks-1.7.1-py3-none-any.whl', 'https://files.pythonhosted.org/packages/8d/59/b4572118e098ac8e46e399a1dd0f2d85403ce8bbaad9ec79373ed6badaf9/PySocks-1.7.1-py3-none-any.whl', '2725bd0a9925919b9b51739eea5f9e2bae91e83288108a9ad338b2e3a4435ee5'),
    @('anki-26.11-cp310-abi3-win_amd64.whl', 'https://files.pythonhosted.org/packages/5c/a7/3035abd7ee7f58ea38a91086ece81782eefd5b6055ecd9e4fd0f60e17d21/anki-26.11-cp310-abi3-win_amd64.whl', '1402a97b61baa88669270193cfa9053b83699f5c4e86550014c955ebba1ae6fc'),
    @('certifi-2026.11.20-py3-none-any.whl', 'https://files.pythonhosted.org/packages/6d/39/5eec3296860b94ac20bb8ed807725b88f6adfab3f343df592afd975f5f86/certifi-2026.11.20-py3-none-any.whl', '7422df25243767b9877031a2248cb14d09ddac9beee846f4cef3d5c9191d488f'),
    @('charset_normalizer-3.5.3-cp314-cp314-win_amd64.whl', 'https://files.pythonhosted.org/packages/a0/4e/0d31216be12c3146dd282b043957805d4dda8806cd7b99c90273d251f0f2/charset_normalizer-3.5.3-cp314-cp314-win_amd64.whl', 'b66a0e045cf859d7418f26a554509b65f21ebb6d90a95152460781939e8264f4'),
    @('decorator-5.3.2-py3-none-any.whl', 'https://files.pythonhosted.org/packages/c0/bb/03ad4489fe19a410fe0065bbfb5424d28455eac9115e9cee7a56b6b1ec37/decorator-5.3.2-py3-none-any.whl', 'd3fb2a434ac31e231d14175ecbda823d83f26b7e45270cd7cd4d0350264b79e2'),
    @('distro-1.9.0-py3-none-any.whl', 'https://files.pythonhosted.org/packages/12/b3/231ffd4ab1fc9d679809f356cebee130ac7daa00d6d6f3206dd4fd137e9e/distro-1.9.0-py3-none-any.whl', '7bffd925d65168f85027d8da9af6bddab658135b840670a223589bc0c8ef02b2'),
    @('idna-3.22-py3-none-any.whl', 'https://files.pythonhosted.org/packages/30/a7/caf58945e4b58d65a2e1600a58874c054186ed409c4ea39de423a0862dcb/idna-3.22-py3-none-any.whl', '31a31af1332d71003834bba75d6ace36b5c68932a27e803d745d3fb0e78988e4'),
    @('markdown-3.11.4-py3-none-any.whl', 'https://files.pythonhosted.org/packages/61/54/188fcc228c71a4ae33244008af08c2e7b1945b657390f56d82dfbe4059f0/markdown-3.11.4-py3-none-any.whl', '2e30b19cead1968f391206e184ca67dfe6805c2eb8f383fb07b4dc90f8288075'),
    @('orjson-3.13.0-cp314-cp314-win_amd64.whl', 'https://files.pythonhosted.org/packages/ad/ea/cf257fc8a7f4b18f5677c22b3a9673a1b51d4b7161f25177ed389b76560e/orjson-3.13.0-cp314-cp314-win_amd64.whl', '6adcaa85d79977659a448b4123a88eb33511a11ed2db243535ad7ea88a6668e0'),
    @('protobuf-7.37.0-cp310-abi3-win_amd64.whl', 'https://files.pythonhosted.org/packages/2d/4f/8f5e5c666de369b3eb8d4db6419425c7bbc7dd1ff8cddad21b0030960772/protobuf-7.37.0-cp310-abi3-win_amd64.whl', 'ede61b5c93df06bbb412067ea5b07cd150e1eddafe368a4434186947a4ae4522'),
    @('requests-2.34.2-py3-none-any.whl', 'https://files.pythonhosted.org/packages/a0/f4/c67b0b3f1b9245e8d266f0f112c500d50e5b4e83cb6f3b71b6528104182a/requests-2.34.2-py3-none-any.whl', '2a0d60c172f83ac6ab31e4554906c0f3b3588d37b5cb939b1c061f4907e278e0'),
    @('typing_extensions-4.16.0-py3-none-any.whl', 'https://files.pythonhosted.org/packages/49/d3/b8441a820a491ddfc024b0b0cf0393375b75ea13866d9c66727e54c2fc80/typing_extensions-4.16.0-py3-none-any.whl', '481caa481374e813c1b176ada14e97f1f67a4539ce9cfeb3f350d78d6370c2e8'),
    @('urllib3-2.8.0-py3-none-any.whl', 'https://files.pythonhosted.org/packages/92/9d/c4e665119135114480843e7ab388fa94d8480650450e6f8e26b70d323a4c/urllib3-2.8.0-py3-none-any.whl', '0cf3cae568d36aa9576b28dfb35f11328f1cb974ca7647d9475ebb86c75ac6e3'),
    @('pillow-13.0.0-cp314-cp314-win_amd64.whl', 'https://files.pythonhosted.org/packages/50/e2/7ad17747517e4c813dca78257d6bb593466f8231baf1384bc98d92745edb/pillow-13.0.0-cp314-cp314-win_amd64.whl', 'f7cbb7a64e7ec664775195e4f81923bc8a93d9451b963f844e59118f63147a7a')
)
$baixadas = (New-Item -ItemType Directory -Path (Join-Path $raiz 'rodas')).FullName
$pacotes = (New-Item -ItemType Directory -Path (Join-Path $raiz 'pacotes')).FullName
foreach ($r in $rodas) {
    $arq = Join-Path $baixadas $r[0]
    Baixar $r[1] $arq $r[2]
    Abrir-Zip $arq $pacotes
}
Write-Output ("{0} rodas conferidas e abertas em {1}" -f $rodas.Count, $pacotes)
Get-ChildItem $pacotes -Recurse -Include '*.pyd', '*.dll', '*.exe' | ForEach-Object {
    $a = Get-AuthenticodeSignature $_.FullName
    Write-Output ("  {0}: {1}" -f $_.FullName.Substring($pacotes.Length + 1), $a.Status)
}

Titulo 'W3. O python.org embeddable 3.14.11 (x64), numa pasta do usuário'
$zipEmbed = Join-Path $raiz 'python-3.14.11-embed-amd64.zip'
Baixar 'https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip' $zipEmbed '52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964'
$embed = Join-Path $raiz 'python-embed'
Abrir-Zip $zipEmbed $embed
Assinatura (Join-Path $embed 'python.exe')
Assinatura (Join-Path $embed 'pythonw.exe')
Assinatura (Join-Path $embed 'python314.dll')
$py = Join-Path $embed 'python.exe'
Rodar $py @('-I', '-S', $previa, $pacotes) 'prévia, 1ª vez'
Rodar $py @('-I', '-S', $previa, $pacotes) 'prévia, 2ª vez'
Rodar $py @('-I', '-S', $imagem, $pacotes) 'imagem pelo Pillow'
$pyw = Join-Path $embed 'pythonw.exe'
$p = Start-Process -FilePath $pyw -ArgumentList @('-I', '-S', "`"$previa`"", "`"$pacotes`"") -Wait -PassThru -WindowStyle Hidden
Write-Output ("pythonw.exe (sem janela): código de saída {0}" -f $p.ExitCode)
Defender
Integridade

Titulo 'W4. O Python da python-build-standalone 3.14.11 (x64, sem assinatura), numa pasta do usuário'
$tgz = Join-Path $raiz 'cpython-3.14.11+20261211-x86_64-pc-windows-msvc-install_only_stripped.tar.gz'
Baixar 'https://github.com/astral-sh/python-build-standalone/releases/download/20261211/cpython-3.14.11%2B20261211-x86_64-pc-windows-msvc-install_only_stripped.tar.gz' $tgz '5247f95c0eb3fa100b7b74257a224e4a82678c3454f006128c52ddff3ac22b50'
$pbs = (New-Item -ItemType Directory -Path (Join-Path $raiz 'python-pbs')).FullName
& tar.exe -xzf $tgz -C $pbs
if ($LASTEXITCODE -ne 0) { throw "tar.exe falhou ($LASTEXITCODE)" }
Assinatura (Join-Path $pbs 'python\python.exe')
Assinatura (Join-Path $pbs 'python\pythonw.exe')
$py = Join-Path $pbs 'python\python.exe'
Rodar $py @('-I', '-S', $previa, $pacotes) 'prévia, 1ª vez'
Rodar $py @('-I', '-S', $previa, $pacotes) 'prévia, 2ª vez'
Defender
Integridade

} catch {
    Write-Output "PAROU COM ERRO: $($_.Exception.Message)"
} finally {
    Titulo 'W5. Limpeza'
    Remove-Item -Recurse -Force $raiz -ErrorAction SilentlyContinue
    Write-Output ("A pasta {0} ainda existe? {1}" -f $raiz, (Test-Path $raiz))
    Write-Output 'Nada foi registrado para subir com o Windows; nenhuma porta foi aberta.'
    Stop-Transcript | Out-Null
}
Write-Output "Resultado em $log"
