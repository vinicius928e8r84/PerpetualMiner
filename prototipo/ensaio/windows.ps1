param([string]$roteiro, [string]$passo)
function Get-CimInstance { @{ Caption = 'Windows de mentira'; BuildNumber = 1 } }
function Get-MpThreatDetection { }
function Get-WinEvent { throw 'sem eventos' }
function Get-AuthenticodeSignature { @{ Status = 'Valid'; SignerCertificate = @{ Subject = 'CN=PSF' } } }
function Get-Item { param($LiteralPath, $Stream, $ErrorAction) if (-not $Stream) { Microsoft.PowerShell.Management\Get-Item -LiteralPath $LiteralPath -Force } }
function Get-NetTCPConnection { param($LocalPort, $State, $OwningProcess, $ErrorAction) if ($OwningProcess) { @{ LocalAddress = '127.0.0.1'; LocalPort = 18733; State = 'Listen' } } }
function Get-FileHash { @{ Hash = '52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964' } }
function Get-Process {
    param($Name, $ErrorAction)
    if ($Name) { if ($Name -eq 'anki' -and (Test-Path "$env:FAKE/anki")) { [pscustomobject]@{ Id = 1; StartTime = 'ontem' } }; return }
    foreach ($id in (bash -c "pgrep() { PATH=`$REAL_PATH command pgrep `"`$@`"; }; pgrep -f 'Prova 1133/[p]onte.py'")) {
        [pscustomobject]@{ Id = [int]$id; Path = "$env:LOCALAPPDATA/PerpetualMiner Prova 1133/python/pythonw.exe"; MainWindowHandle = 0; SessionId = [int](Test-Path "$env:FAKE/entrou") }
    }
}
function Stop-Process { param([Parameter(ValueFromPipeline)]$p, [switch]$Force) process { /bin/kill -9 $p.Id } }
function Invoke-WebRequest {
    param([switch]$UseBasicParsing, $TimeoutSec, $Uri, $OutFile)
    if (-not $OutFile) { return Microsoft.PowerShell.Utility\Invoke-WebRequest -TimeoutSec 2 -Uri $Uri }
    $d = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid()); New-Item -ItemType Directory $d | Out-Null
    'x' > "$d/pythonw.exe"; [IO.Compression.ZipFile]::CreateFromDirectory($d, $OutFile); Remove-Item -Recurse $d
    if (Test-Path "$env:FAKE/mexe") { 'mais' >> "$env:APPDATA/Anki2/User 1/collection.anki2" }
}
function Subir { bash -c 'setsid nohup python3 -I -S "$0/ponte.py" "$0" 18733 $(( $(date +%s) + 86400 )) >/dev/null 2>&1 &' "$env:LOCALAPPDATA/PerpetualMiner Prova 1133" }
function Start-Process { Subir }
function New-Object {
    param($TypeName, $ComObject)
    if (-not $ComObject) { return Microsoft.PowerShell.Utility\New-Object $TypeName }
    $c = [pscustomobject]@{}
    $c | Add-Member ScriptMethod CreateShortcut { param($a) $s = [pscustomobject]@{ TargetPath = ''; Arguments = ''; WorkingDirectory = ''; WindowStyle = 1; A = $a }; $s | Add-Member ScriptMethod Save { 'atalho' > $this.A }; $s }
    $c
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
if ($passo -eq 'conferir' -and (Test-Path "$env:FAKE/entrou") -and -not (Get-Process)) { Subir; Start-Sleep 1 }
$inicio = Join-Path $env:APPDATA 'Inicializar'; New-Item -ItemType Directory -Force $inicio | Out-Null
$texto = (Get-Content -Raw $roteiro).Replace("[Environment]::GetFolderPath('Startup')", "'$inicio'").Replace('[Diagnostics.Process]::GetCurrentProcess().SessionId', '0')
$copia = "$roteiro.ensaio.ps1"; Set-Content $copia $texto
& $copia $passo
