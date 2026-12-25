# PROTÓTIPO: prova real de uma Ponte mínima no PC Windows do dono (ticket 1133 do mapa 1118).
# Quem roda é o chief, e só depois de combinar com o dono: ver LEIA-ME.md. Nenhum worker roda isto.
# Quem chama é o ../prova.sh, que faz os três passos com um comando só.
#
# Uso (Windows PowerShell comum, sem administrador):
#   powershell -NoProfile -ExecutionPolicy Bypass -File roteiro.ps1 instalar | confirmar | conferir | desfazer
#   instalar  copia a Ponte e um Python próprio para uma pasta da prova, põe um atalho na pasta
#             Inicializar e mede. Se o Windows mostrar um aviso, é neste passo.
#             O que ela instala vale só 10 minutos: se o ssh cair, a prova se tira sozinha.
#   confirmar quem instalou ainda está vivo: a validade passa a ser a inteira (24 horas).
#   conferir  só lê: a Ponte responde? quando subiu, comparado com a entrada na sessão? algum bloqueio?
#   desfazer  tira o atalho e a pasta, e confere que saíram. Pode ser repetido.
#
# Nunca a porta 8766, nunca o Anki nem os dados do dono.
param([Parameter(Mandatory = $true)][ValidateSet('instalar', 'confirmar', 'conferir', 'desfazer')][string]$Passo)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$porta = 18733
$raiz = Join-Path $env:LOCALAPPDATA 'PerpetualMiner Prova 1133'
$python = Join-Path $raiz 'python'
$pythonw = Join-Path $python 'pythonw.exe'
$ponte = Join-Path $raiz 'ponte.py'
$registro = Join-Path $raiz 'ponte.log'
$inicializar = [Environment]::GetFolderPath('Startup')
$atalho = Join-Path $inicializar 'PerpetualMiner Prova 1133.lnk'
$validade = if ($env:PROVA_VALIDADE_S) { [int]$env:PROVA_VALIDADE_S } else { 86400 }  # depois disto a própria Ponte se desinstala
$provisoria = if ($env:PROVA_PROVISORIA_S) { [int]$env:PROVA_PROVISORIA_S } else { 600 }  # até o confirmar
$url = 'https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip'
$sha = '52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964'

function Saude {
    try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 -Uri "http://127.0.0.1:$porta/health").Content } catch { $null }
}
function Porta-Ocupada {
    $cliente = New-Object Net.Sockets.TcpClient
    try { $cliente.Connect('127.0.0.1', $porta); $true } catch { $false } finally { $cliente.Close() }
}
function Processos-Da-Prova {
    @(Get-Process | Where-Object { $_.Path -and $_.Path.StartsWith($raiz, [StringComparison]::OrdinalIgnoreCase) })
}
function Mostrar-Registro {
    '--- ponte.log'
    if (Test-Path -LiteralPath $registro) { Get-Content -LiteralPath $registro -Encoding UTF8 } else { '(não existe)' }
}
function Mostrar-Anki {
    if (Get-Process -Name anki -ErrorAction SilentlyContinue) { 'Anki: ABERTO (a prova não o toca)' } else { 'Anki: fechado' }
}
function Mostrar-Arquivo($arquivo) {
    $a = Get-AuthenticodeSignature -LiteralPath $arquivo
    $quem = if ($a.SignerCertificate) { $a.SignerCertificate.Subject } else { '(ninguém)' }
    $zona = Get-Item -LiteralPath $arquivo -Stream Zone.Identifier -ErrorAction SilentlyContinue
    '{0}: assinatura {1}, de {2}; marca da internet: {3}' -f (Split-Path $arquivo -Leaf), $a.Status, $quem, $(if ($zona) { 'SIM' } else { 'não' })
}
function Mostrar-Bloqueios {
    $desde = if (Test-Path -LiteralPath $raiz) { (Get-Item -LiteralPath $raiz).CreationTime } else { (Get-Date).AddHours(-1) }
    try {
        $achados = @(Get-MpThreatDetection -ErrorAction Stop | Where-Object { $_.InitialDetectionTime -gt $desde })
        if ($achados) { $achados | Format-List ThreatID, InitialDetectionTime, Resources | Out-String } else { 'Defender: nenhuma detecção desde a instalação' }
    } catch { "Defender: não deu para ler ($($_.Exception.Message))" }
    try {
        Get-WinEvent -FilterHashtable @{ LogName = 'Microsoft-Windows-CodeIntegrity/Operational'; StartTime = $desde; Id = 3076, 3077 } -ErrorAction Stop |
            Format-List TimeCreated, Id, Message | Out-String
    } catch { "Controle Inteligente de Aplicativos, bloqueios desde a instalação: $($_.Exception.Message)" }
}

function Impressao-Do-Anki {  # só nome, tamanho e data dos arquivos: nunca abre nem lê um arquivo do Anki
    $pastas = @((Join-Path $env:APPDATA 'Anki2'), (Join-Path $env:LOCALAPPDATA 'AnkiProgramFiles'), (Join-Path $env:LOCALAPPDATA 'Programs\Anki')) | Where-Object { Test-Path -LiteralPath $_ }
    $linhas = @(foreach ($p in $pastas) {
        Get-ChildItem -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue | ForEach-Object {
            '{0}|{1}|{2}' -f $_.FullName, $(if ($_.PSIsContainer) { 0 } else { $_.Length }), $_.LastWriteTimeUtc.Ticks
        }
    })
    $sha256 = [Security.Cryptography.SHA256]::Create()
    $soma = $sha256.ComputeHash([Text.Encoding]::UTF8.GetBytes((($linhas | Sort-Object) -join "`n")))
    '{0} arquivos, {1}' -f $linhas.Count, ([BitConverter]::ToString($soma) -replace '-').Substring(0, 16).ToLower()
}
function Processo-Do-Anki {
    $a = @(Get-Process -Name anki -ErrorAction SilentlyContinue | Sort-Object Id)
    if ($a.Count) { ($a | ForEach-Object { 'aberto, pid {0}, desde {1}' -f $_.Id, $_.StartTime }) -join '; ' } else { 'fechado' }
}
function Dono-Da-8766 {
    (Get-NetTCPConnection -LocalPort 8766 -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $_.OwningProcess } | Sort-Object -Unique) -join ' '
}
function Foto-Do-Anki {
    $um = Impressao-Do-Anki; Start-Sleep -Seconds 2; $dois = Impressao-Do-Anki
    @{ Quieto = ($um -eq $dois); Arquivos = $dois; Programa = (Processo-Do-Anki); Porta = (Dono-Da-8766) }
}
function Comparar-O-Anki($antes, $passo) {
    $arquivos = Impressao-Do-Anki; $programa = Processo-Do-Anki; $dono = Dono-Da-8766
    "ANKI, arquivos: antes [$($antes.Arquivos)] depois [$arquivos]"
    "ANKI, programa: antes [$($antes.Programa)] depois [$programa]"
    "ANKI, porta 8766: antes [$($antes.Porta)] depois [$dono]"
    if ($arquivos -eq $antes.Arquivos -and $programa -eq $antes.Programa -and $dono -eq $antes.Porta) { "ANKI INTOCADO em $passo" }
    elseif (-not $antes.Quieto -or $antes.Programa -ne 'fechado' -or $programa -ne 'fechado') { "ANKI EM USO em ${passo}: a comparação não prova nada" }
    else { "ANKI MUDOU em $passo" }
}
function O-Que-A-Ponte-Usa {
    foreach ($p in Processos-Da-Prova) {
        $rede = Get-NetTCPConnection -OwningProcess $p.Id -ErrorAction SilentlyContinue | ForEach-Object { '{0}:{1} {2}' -f $_.LocalAddress, $_.LocalPort, $_.State } | Sort-Object -Unique
        "PONTE, rede: $($rede -join '; ')"
    }
}

function Gravar-Limpeza($onde) {
    # Atalho que tira a pasta e a si mesmo. Fica na Inicializar enquanto a instalação não termina: se o ssh cair e
    # matar este processo, a próxima entrada na sessão limpa tudo. A Ponte também o usa quando a prova vence.
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut($onde)
    $s.TargetPath = Join-Path $env:SystemRoot 'System32\cmd.exe'
    $s.Arguments = '/d /c "for /l %i in (1,1,30) do @(if exist "{0}" (rd /s /q "{0}" 2>nul & if exist "{0}" ping -n 2 127.0.0.1 >nul)) & reg delete "{2}" /v "StartupTNoti{3}" /f & if not exist "{0}" if exist "{1}" del /f "{1}""' -f $raiz, $atalho, 'HKCU\Software\Microsoft\Windows\CurrentVersion\RunNotification', (Split-Path $atalho -Leaf)
    $s.WorkingDirectory = $env:SystemRoot
    $s.WindowStyle = 7
    $s.Save()
}
function Montar {
    Gravar-Limpeza $atalho
    New-Item -ItemType Directory -Path $raiz | Out-Null
    Gravar-Limpeza (Join-Path $raiz 'limpar.lnk')
    $zip = Join-Path $raiz 'python.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip
    $tem = (Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash.ToLower()
    if ($tem -ne $sha) { throw "o Python baixado não confere (sha256 $tem)" }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::ExtractToDirectory($zip, $python)
    Remove-Item -LiteralPath $zip
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ponte.py') -Destination $ponte
    Mostrar-Arquivo $pythonw
}
function Registrar([int]$segundos) {
    $s = (New-Object -ComObject WScript.Shell).CreateShortcut($atalho)
    $s.TargetPath = $pythonw
    $s.Arguments = '-I -S "{0}" "{1}" {2} {3}' -f $ponte, $raiz, $porta, ([DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + $segundos)
    $s.WorkingDirectory = $raiz
    $s.WindowStyle = 1
    $s.Save()
    "atalho gravado às $(Get-Date -Format HH:mm:ss) em $atalho, valendo $segundos s"
}
function Medir {
    $relogio = [Diagnostics.Stopwatch]::StartNew()
    Start-Process -FilePath $atalho
    while (-not ($resposta = Saude)) {
        if ($relogio.Elapsed.TotalSeconds -gt 30) { throw 'a Ponte não respondeu em 30 s' }
        Start-Sleep -Milliseconds 100
    }
    '1ª subida, pelo atalho: respondeu em {0} ms: {1}' -f $relogio.ElapsedMilliseconds, $resposta
    foreach ($p in Processos-Da-Prova) { 'janela aberta pelo processo {0}: {1}' -f $p.Id, $(if ($p.MainWindowHandle -ne 0) { 'SIM' } else { 'nenhuma' }) }
}

function Soltar-A-Porta-Se-For-Por-SSH([int]$sessao) {
    # Por SSH a Ponte nasce na sessão 0, sem tela, e não sai quando o dono sai da sessão dele: ela seguraria
    # a porta, e a que o atalho sobe na entrada sairia logo. Para aqui; quem sobe na entrada é só o atalho.
    if ($sessao -ne 0) { return }
    Processos-Da-Prova | Stop-Process -Force
    for ($i = 0; $i -lt 25 -and (Porta-Ocupada); $i++) { Start-Sleep -Milliseconds 200 }
    if (Porta-Ocupada) { throw 'a Ponte da sessão sem tela não soltou a porta' }
    'instalada por SSH (sessão 0): a Ponte foi parada, e só volta quando o dono entrar na sessão'
}

function Instalar {
    if ((Test-Path -LiteralPath $raiz) -or (Test-Path -LiteralPath $atalho)) { throw 'Já há uma prova instalada. Rode desfazer antes.' }
    if (Porta-Ocupada) { throw "A porta $porta já está em uso por outro programa. Nada foi feito." }
    if ($env:PROCESSOR_ARCHITECTURE -ne 'AMD64') { throw "Só há Python para x64, e este PC é $env:PROCESSOR_ARCHITECTURE. Nada foi feito." }
    $so = Get-CimInstance Win32_OperatingSystem
    '{0}, build {1}' -f $so.Caption, $so.BuildNumber
    $ci = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue
    "Controle Inteligente de Aplicativos: '$($ci.VerifiedAndReputablePolicyState)' (0 desligado, 1 bloqueando, 2 avaliação)"
    Mostrar-Anki
    $anki = Foto-Do-Anki
    $completa = $false
    try {
        Montar; Registrar $provisoria; Medir; O-Que-A-Ponte-Usa; Mostrar-Bloqueios
        Soltar-A-Porta-Se-For-Por-SSH ([Diagnostics.Process]::GetCurrentProcess().SessionId)
        $completa = $true
        Comparar-O-Anki $anki 'instalar'
        "MONTADA por $provisoria s: falta o confirmar."
    } catch {
        "ERRO: $($_.Exception.Message)"
    } finally {
        if (-not $completa) { Tirar; 'PAROU NO MEIO: desfazendo'; Desfazer }  # sem o ssh, escrever dá erro: tira antes
    }
}

function Confirmar {
    if (-not (Test-Path -LiteralPath $ponte) -or -not (Test-Path -LiteralPath $atalho)) { throw 'Não há prova montada para confirmar.' }
    Registrar $validade
    "INSTALADA. O atalho fica na pasta Inicializar até o desfazer; depois de $validade s a prova se desinstala sozinha."
}

function Conferir {
    "agora: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
    $explorer = Get-Process -Name explorer -ErrorAction SilentlyContinue | Sort-Object StartTime | Select-Object -First 1
    if ($explorer) { "entrada na sessão (início do Explorer): $($explorer.StartTime.ToString('yyyy-MM-dd HH:mm:ss'))" }
    Mostrar-Anki
    "atalho na pasta Inicializar: $(Test-Path -LiteralPath $atalho)"
    $saude = Saude
    "resposta do /health: [$saude]"
    Mostrar-Registro
    Mostrar-Bloqueios
    $naTela = @(Processos-Da-Prova | Where-Object { $_.SessionId -ne 0 }).Count -gt 0
    "MARCAS saude=$([int][bool]$saude) entrou=$([int]($naTela -and [bool]$saude)) acordou=0"
}

function Rastros-No-Registro {  # o que o Windows anota com o nome do atalho; nada mais dessas chaves é lido nem tocado
    $nome = Split-Path $atalho -Leaf; $base = 'HKCU:\Software\Microsoft\Windows\CurrentVersion'
    foreach ($par in @("$base\RunNotification", "StartupTNoti$nome"), @("$base\Explorer\StartupApproved\StartupFolder", $nome)) {
        if ($null -ne (Get-ItemProperty -Path $par[0] -Name $par[1] -ErrorAction SilentlyContinue)) { , $par }
    }
}
function Tirar {
    Remove-Item -LiteralPath $atalho -Force -ErrorAction SilentlyContinue
    Processos-Da-Prova | Stop-Process -Force -ErrorAction SilentlyContinue
    for ($i = 0; $i -lt 25 -and (Test-Path -LiteralPath $raiz); $i++) {
        Remove-Item -LiteralPath $raiz -Recurse -Force -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $raiz) { Start-Sleep -Milliseconds 200 }
    }
    Get-ChildItem -LiteralPath ([IO.Path]::GetTempPath()) -Directory -Filter 'pm-prova-*' -ErrorAction SilentlyContinue |  # de passos que caíram no meio
        Where-Object { $_.FullName -ne $PSScriptRoot } | Remove-Item -Recurse -Force -ErrorAction SilentlyContinue
    foreach ($par in Rastros-No-Registro) { Remove-ItemProperty -Path $par[0] -Name $par[1] -Force -ErrorAction SilentlyContinue }
}
function Desfazer {
    $anki = Foto-Do-Anki
    Mostrar-Registro
    Tirar
    $sobrou = @()
    if (Test-Path -LiteralPath $atalho) { $sobrou += $atalho }
    if (Test-Path -LiteralPath $raiz) { $sobrou += $raiz }
    if (Processos-Da-Prova) { $sobrou += 'o processo da Ponte' }
    if (Porta-Ocupada) { $sobrou += "alguém ainda escuta na $porta" }
    foreach ($par in Rastros-No-Registro) { $sobrou += "no registro: $($par -join ' ')" }
    Comparar-O-Anki $anki 'desfazer'
    if ($sobrou) { $sobrou | ForEach-Object { "SOBROU: $_" } } else { 'SAIU TUDO: o atalho, a pasta, o processo e a porta' }
}

& $Passo
