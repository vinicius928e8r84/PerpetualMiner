<#
Pesquisa "a Ponte abre e fecha o Anki": o que a pessoa vê no Windows quando um processo em segundo plano abre o Anki.
Roteiro para o chief, no PC Windows do dono, com a pessoa (ou o chief) olhando a tela. NÃO RODADO: escrito na VPS,
só conferido pelo analisador do PowerShell 7.7.1. Feito para o Windows PowerShell 5.1.

Uso (numa janela do PowerShell, sem ser administrador):
  powershell -NoProfile -ExecutionPolicy Bypass -File medir-no-windows.ps1 -Anki "<caminho do anki.exe>" -Base "<pasta do fazer-a-base.py>"

  -Anki: o programa que o abridor do dono abre (a linha $anki do abrir-o-anki.ps1, na pasta user_files\abridor do complemento).
  -Base: uma pasta feita por `python3 fazer-a-base.py <pasta>` (em qualquer computador, e copiada para o Windows).
         O script nunca a usa: copia-a para uma pasta nova no TEMP a cada jeito, e apaga as cópias no fim.

Para cada jeito de abrir, o script:
  1. pede para clicar no Bloco de Notas e digitar algo (o Notepad fica em primeiro plano e recebe a última entrada,
     como a pessoa trabalhando em outra janela; a Ponte não é o processo da frente);
  2. espera 10 s e abre o Anki com -b <cópia da base> -p Teste;
  3. anota a cada 0,25 s a janela da frente (o processo dono) e as janelas do Anki (título, visível, minimizada),
     até a janela "Teste - Anki" aparecer, e mais 8 s;
  4. fecha com CloseMainWindow() (o mesmo pedido do conserto do Windows, conserto_do_anki_windows.py) e mede a saída;
     se o Anki não sair em 60 s, Stop-Process.
O que a pessoa viu (botão piscando na barra de tarefas, janela na frente, "Checking...") o chief anota à mão em "Notas".

Proteções: não roda se há um Anki aberto (a chave de instância única não depende da pasta base: abrir outro só
traria o Anki da pessoa para a frente); não toca %APPDATA%\Anki2; não precisa de login no AnkiWeb.
#>
param(
  [Parameter(Mandatory = $true)] [string] $Anki,
  [Parameter(Mandatory = $true)] [string] $Base
)
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class PmJanelas {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct STARTUPINFO {
    public int cb; public string lpReserved; public string lpDesktop; public string lpTitle;
    public int dwX; public int dwY; public int dwXSize; public int dwYSize; public int dwXCountChars; public int dwYCountChars;
    public int dwFillAttribute; public int dwFlags; public short wShowWindow; public short cbReserved2;
    public IntPtr lpReserved2; public IntPtr hStdInput; public IntPtr hStdOutput; public IntPtr hStdError;
  }
  [StructLayout(LayoutKind.Sequential)]
  public struct PROCESS_INFORMATION { public IntPtr hProcess; public IntPtr hThread; public int dwProcessId; public int dwThreadId; }
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  static extern bool CreateProcessW(string app, StringBuilder cmd, IntPtr pa, IntPtr ta, bool inherit, uint flags,
                                    IntPtr env, string dir, ref STARTUPINFO si, out PROCESS_INFORMATION pi);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  // STARTF_USESHOWWINDOW = 1: o primeiro ShowWindow do processo usa wShowWindow (documentação do ShowWindow).
  public static int Abrir(string linha, short mostrar) {
    STARTUPINFO si = new STARTUPINFO();
    si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
    si.dwFlags = 1;
    si.wShowWindow = mostrar;
    PROCESS_INFORMATION pi;
    if (!CreateProcessW(null, new StringBuilder(linha), IntPtr.Zero, IntPtr.Zero, false, 0, IntPtr.Zero, null, ref si, out pi))
      throw new System.ComponentModel.Win32Exception();
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
    return pi.dwProcessId;
  }
  public static uint DonoDe(IntPtr h) { uint pid; GetWindowThreadProcessId(h, out pid); return pid; }
  public static string Titulo(IntPtr h) { StringBuilder s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }
  public static List<string> JanelasDe(uint[] pids) {
    List<string> saida = new List<string>();
    EnumWindows(delegate (IntPtr h, IntPtr l) {
      if (Array.IndexOf(pids, DonoDe(h)) >= 0 && IsWindowVisible(h)) {
        string t = Titulo(h);
        if (t.Length > 0) saida.Add(t + (IsIconic(h) ? " [minimizada]" : ""));
      }
      return true;
    }, IntPtr.Zero);
    saida.Sort();
    return saida;
  }
}
"@

# Os processos do Anki: os que rodam um programa da pasta do anki.exe (o Anki do instalador novo e o redirecionador
# pythonw.exe do .venv do instalador antigo ficam abaixo dela), mais os filhos do processo que o script abriu.
function ProcessosDoAnki($todos) {
  $pasta = Split-Path -Parent $Anki
  @($todos | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($pasta, [StringComparison]::OrdinalIgnoreCase) })
}

function PidsDoAnki([int] $raiz) {
  $todos = @(Get-CimInstance Win32_Process)
  $pids = @([uint32]$raiz) + @(ProcessosDoAnki $todos | ForEach-Object { [uint32]$_.ProcessId })
  $cresceu = $true
  while ($cresceu) {
    $cresceu = $false
    foreach ($p in $todos) {
      if (($pids -contains [uint32]$p.ParentProcessId) -and -not ($pids -contains [uint32]$p.ProcessId)) { $pids += [uint32]$p.ProcessId; $cresceu = $true }
    }
  }
  [uint32[]]$pids
}

function AnkiAberto { @(ProcessosDoAnki @(Get-CimInstance Win32_Process)).Count -gt 0 }

function Frente {
  $h = [PmJanelas]::GetForegroundWindow()
  if ($h -eq [IntPtr]::Zero) { return $null }
  $dono = [PmJanelas]::DonoDe($h)
  $nome = (Get-Process -Id $dono -ErrorAction SilentlyContinue).ProcessName
  return ('{0}: {1}' -f $nome, [PmJanelas]::Titulo($h))
}

$jeitos = @(
  @{ nome = 'A_Start-Process_como_o_abridor_de_hoje'; mostrar = $null; estilo = $null },
  @{ nome = 'B_Start-Process_-WindowStyle_Minimized'; mostrar = $null; estilo = 'Minimized' },
  @{ nome = 'C_CreateProcess_SW_SHOWMINNOACTIVE_7'; mostrar = 7; estilo = $null }
)

if (-not (Test-Path -LiteralPath $Anki -PathType Leaf)) { throw "não achei o Anki em $Anki" }
if (-not (Test-Path -LiteralPath (Join-Path $Base 'prefs21.db') -PathType Leaf)) { throw "a pasta $Base não tem prefs21.db (use o fazer-a-base.py)" }
if (AnkiAberto) { throw 'há um Anki aberto: feche-o antes (nada foi aberto)' }

$resultado = [ordered]@{
  windows = (Get-CimInstance Win32_OperatingSystem).Version
  anki = (Get-Item -LiteralPath $Anki).VersionInfo.ProductVersion
  jeitos = @()
}
$copias = @()
$i = 0
Start-Process notepad.exe
foreach ($jeito in $jeitos) {
  $i++
  $base = Join-Path $env:TEMP ("pm-ponte-1123-base-{0}-{1}" -f $i, [guid]::NewGuid().ToString('N').Substring(0, 8))
  Copy-Item -LiteralPath $Base -Destination $base -Recurse
  $copias += $base
  Write-Host ""
  Write-Host ("Jeito {0}. Clique no Bloco de Notas e digite qualquer coisa. O Anki abre em 10 s; depois, não mexa." -f $jeito.nome)
  Start-Sleep -Seconds 10
  $antes = Frente
  $t0 = [Diagnostics.Stopwatch]::StartNew()
  $argumentos = ('-b "{0}" -p "Teste"' -f $base)
  if ($null -ne $jeito.mostrar) {
    $pidAberto = [PmJanelas]::Abrir(('"{0}" {1}' -f $Anki, $argumentos), [int16]$jeito.mostrar)
  } elseif ($jeito.estilo) {
    $pidAberto = (Start-Process -FilePath $Anki -ArgumentList $argumentos -WindowStyle $jeito.estilo -PassThru).Id
  } else {
    $pidAberto = (Start-Process -FilePath $Anki -ArgumentList $argumentos -PassThru).Id
  }
  $linha = @()
  $ultimo = $null
  $perfilEm = $null
  while ($t0.Elapsed.TotalSeconds -lt 120) {
    $pids = PidsDoAnki $pidAberto
    $agora = [math]::Round($t0.Elapsed.TotalSeconds, 2)
    $estado = [ordered]@{ frente = (Frente); anki = (([PmJanelas]::JanelasDe($pids)) -join ' | ') }
    $chave = $estado.frente + '#' + $estado.anki
    if ($chave -ne $ultimo) { $linha += [ordered]@{ s = $agora; frente = $estado.frente; anki = $estado.anki }; $ultimo = $chave }
    if ($null -eq $perfilEm -and $estado.anki -like '*Teste - Anki*') { $perfilEm = $agora }
    if ($null -ne $perfilEm -and $agora -gt $perfilEm + 8) { break }
    Start-Sleep -Milliseconds 250
  }
  $fecho = [ordered]@{}
  $ids = [int[]](PidsDoAnki $pidAberto)
  $comJanela = @(Get-Process -Id $ids -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like '*Teste - Anki*' })
  $t1 = [Diagnostics.Stopwatch]::StartNew()
  foreach ($p in $comJanela) { $fecho.pediu = [bool]$p.CloseMainWindow() }
  while ($t1.Elapsed.TotalSeconds -lt 60 -and (AnkiAberto)) { Start-Sleep -Milliseconds 250 }
  if (AnkiAberto) {
    $fecho.saiu_em_s = $null
    ProcessosDoAnki @(Get-CimInstance Win32_Process) | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    $fecho.precisou_de_stop_process = $true
  } else {
    $fecho.saiu_em_s = [math]::Round($t1.Elapsed.TotalSeconds, 2)
  }
  $fecho.frente_depois = Frente
  $resultado.jeitos += [ordered]@{
    jeito = $jeito.nome; frente_antes = $antes; janela_do_perfil_s = $perfilEm; linha_do_tempo = $linha; fecho = $fecho
    notas = '(o chief escreve: o botão piscou? a janela veio para a frente? apareceu "Checking..."?)'
  }
  Start-Sleep -Seconds 3
}
foreach ($c in $copias) { Remove-Item -LiteralPath $c -Recurse -Force -ErrorAction SilentlyContinue }
$resultado.sobrou_anki = AnkiAberto
$resultado | ConvertTo-Json -Depth 6
