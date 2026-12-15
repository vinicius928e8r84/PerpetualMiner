# 7. Não provado, e o roteiro do Windows (para o chief)

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md).

O Mac e o PC com Windows não foram usados. Tudo o que só eles mostram está aqui.

## Mac: para a prova no Mac

Estes pontos cabem na [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), que já vai registrar um agente de login e capturar a tela:

1. **O nome no painel.** Que nome aparece em **System Settings > General > Login Items & Extensions > App Background Activity** quando o `ProgramArguments` aponta para o `python3.13` de dentro do `Anki.app`? E com `AssociatedBundleIdentifiers` = `net.ankiweb.anki`? E com o `/usr/bin/open` do item de hoje? ([parte 1](1-mac-o-item-de-login-e-o-nome.md))
2. **O texto da notificação** que aparece quando o agente é gravado. Capture a tela.
3. **A pergunta do macOS 26.** Se a Ponte for iniciada pelo complemento (filha do Anki) e o Anki for fechado, o macOS 26 pergunta se ela continua? E se ela for iniciada por `launchctl`?
4. **A rede local.** A Ponte escutando em `127.0.0.1` dispara algum pedido de rede local?
5. **A quarentena.** Um arquivo gravado pelo Anki ou pelo Python do Anki fica com o atributo `com.apple.quarantine`? Confira com `xattr -l <arquivo>`.
6. **O atraso.** O tempo de resposta da Ponte muda entre sem `ProcessType` e com `ProcessType` = `Interactive`? ([parte 3](3-mac-app-nap-e-o-sono.md))

As ferramentas de diagnóstico são `sfltool dumpbtm` e `log stream --predicate "subsystem = 'com.apple.backgroundtaskmanagement'"`.

## Windows: o que está não provado

1. Se existe uma notificação de "app novo na inicialização", e com que texto ([parte 4](4-windows-pasta-inicializar-chave-run-e-tarefa.md)). Roteiro W2.
2. Que nome e que editor aparecem em **Configurações > Aplicativos > Inicialização** para um atalho e para uma chave `Run` que rodam o `pythonw.exe`, e se a tarefa agendada aparece ali. Roteiro W2.
3. Se o `pythonw.exe` roda o `.py` sem janela nenhuma. Roteiro W2 e W3.
4. Se um usuário comum consegue criar a tarefa de logon com `schtasks /sc ONLOGON` sem `/ru`, e se consegue com um gatilho só do próprio usuário. Roteiro W2.
5. Se o `schtasks /create` grava "não iniciar na bateria", "parar na bateria" e o limite de 72 horas. Roteiro W2.
6. Se os arquivos gravados pelo `zipfile` do Python ficam sem a marca `Zone.Identifier`, mesmo vindo de um `.zip` marcado. Roteiro W4.
7. Se um `.exe` nosso sem assinatura roda sem a marca, e o que aparece com a marca. Roteiro W4.
8. Com o Controle Inteligente de Aplicativos bloqueando, se o `pythonw.exe` da Python Software Foundation roda o `.py`, e se o `.exe` sem assinatura é barrado. Roteiro W0, W3 e W4.

## O roteiro

Ele pode ser rodado sozinho ou dentro da [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133), que usa o mesmo PC e também precisa sair e entrar na sessão.

As regras:

- Use o **Windows PowerShell** (`powershell.exe`) **comum**, e não "Executar como administrador". Nenhum passo precisa de administrador.
- Não toca no Anki, nos perfis, nem na porta 8766.
- Tudo fica numa pasta `ponte-w1-<guid>` em `%TEMP%`, mais quatro registros de inicialização com nomes `Ponte teste W2`, `PonteTesteW2`, `PonteTesteW2a` e `PonteTesteW2b`. O bloco W5 apaga tudo e confere.
- O passo entre W2 e W3 é **sair e entrar na sessão do dono**. Combine com o dono antes.

**W0. O estado do PC.** Só lê.

```powershell
$p = Get-ItemProperty "HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy" -ErrorAction SilentlyContinue
"Controle Inteligente: '$($p.VerifiedAndReputablePolicyState)' (0 desligado, 1 bloqueando, 2 avaliacao)"
"Administrador nesta janela: " + ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$v = Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion"; "Windows: $($v.ProductName) $($v.DisplayVersion) build $($v.CurrentBuild).$($v.UBR)"
```

Espera-se "Administrador nesta janela: False". Se der `True`, abra outra janela sem elevar. Anote o estado do Controle Inteligente: ele decide como ler W3 e W4.

**W1. A pasta de teste e o Python embutível.**

```powershell
$d = Join-Path $env:TEMP ("ponte-w1-" + [guid]::NewGuid()); New-Item -ItemType Directory $d | Out-Null
$zip = Join-Path $d "python-embed.zip"
Invoke-WebRequest "https://www.python.org/ftp/python/3.13.17/python-3.13.17-embed-amd64.zip" -OutFile $zip -UseBasicParsing
$h = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
if ($h -ne "9e35319bffedab8b36ad44d8f377cb4f1733bcec257a0b6d04d94f01486ddb38") { throw "sha256 diferente: $h (pare aqui)" }
Expand-Archive $zip (Join-Path $d "py")
Set-Content (Join-Path $d "teste.py") -Encoding ascii -Value @'
import os, sys, time
pasta = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(pasta, "ponte.log"), "a", encoding="utf-8") as f:
    f.write(time.strftime("%Y-%m-%d %H:%M:%S") + " " + (sys.argv[1] if len(sys.argv) > 1 else "?") + "\n")
'@
& (Join-Path $d "py\python.exe") -I (Join-Path $d "teste.py") manual
Get-Content (Join-Path $d "ponte.log"); "pasta: $d"
```

Espera-se uma linha com a hora e `manual`. O sha256 é o que o python.org publica para esse arquivo. Se o Controle Inteligente estiver em 1 e barrar o `python.exe`, anote a mensagem e pule para W5.

**W2. Os quatro caminhos de inicialização.**

```powershell
$d = (Get-ChildItem $env:TEMP -Directory -Filter "ponte-w1-*" | Sort-Object CreationTime | Select-Object -Last 1).FullName
$pyw = Join-Path $d "py\pythonw.exe"; $t = Join-Path $d "teste.py"
Get-Date -Format o | Set-Content (Join-Path $d "inicio.txt")
# 1. atalho na pasta Inicializar
$lnk = Join-Path ([Environment]::GetFolderPath("Startup")) "Ponte teste W2.lnk"
$s = (New-Object -ComObject WScript.Shell).CreateShortcut($lnk); $s.TargetPath = $pyw; $s.Arguments = "`"$t`" inicializar"; $s.WorkingDirectory = $d; $s.Save()
# 2. chave Run do usuario
New-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "PonteTesteW2" -Value "`"$pyw`" `"$t`" run" -PropertyType String -Force | Out-Null
# 3. tarefa como o `bridge/` antigo: /SC ONLOGON sem /RU
$a = Start-Process schtasks -ArgumentList "/Create /TN PonteTesteW2a /SC ONLOGON /RL LIMITED /F /TR `"\`"$pyw\`" \`"$t\`" tarefa-a`"" -NoNewWindow -Wait -PassThru -RedirectStandardOutput (Join-Path $d "w2a.out") -RedirectStandardError (Join-Path $d "w2a.err")
"tarefa-a: codigo $($a.ExitCode)"; Get-Content (Join-Path $d "w2a.out"), (Join-Path $d "w2a.err")
# 4. tarefa com gatilho so do usuario atual
$eu = "$env:USERDOMAIN\$env:USERNAME"
try {
  Register-ScheduledTask -TaskName PonteTesteW2b -Action (New-ScheduledTaskAction -Execute $pyw -Argument "`"$t`" tarefa-b" -WorkingDirectory $d) -Trigger (New-ScheduledTaskTrigger -AtLogOn -User $eu) -Principal (New-ScheduledTaskPrincipal -UserId $eu -LogonType Interactive -RunLevel Limited) -ErrorAction Stop | Out-Null
  "tarefa-b: registrada" } catch { "tarefa-b: ERRO $($_.Exception.Message)" }
# o que ficou gravado nas tarefas
foreach ($n in "PonteTesteW2a", "PonteTesteW2b") {
  $x = schtasks /Query /TN $n /XML 2>$null
  if ($x) { $x = [xml]($x -join "`n"); "$n | gatilho de: '$($x.Task.Triggers.LogonTrigger.UserId)' | nao inicia na bateria: '$($x.Task.Settings.DisallowStartIfOnBatteries)' | para na bateria: '$($x.Task.Settings.StopIfGoingOnBatteries)' | limite: '$($x.Task.Settings.ExecutionTimeLimit)'" }
  else { "$n | nao existe" } }
```

Depois do bloco:

1. Espere **2 minutos** olhando o canto da tela. Apareceu alguma notificação? Capture a tela e anote o texto.
2. Abra **Configurações > Aplicativos > Inicialização** e o **Gerenciador de Tarefas > Aplicativos de inicialização**. Capture as duas telas. Para cada linha nova, anote o nome, o editor, o estado e o impacto. Anote se alguma das tarefas aparece ali.
3. Combine com o dono e **saia e entre na sessão**. Anote se alguma janela piscou.

O que se espera:

- **A tarefa-a:** `codigo 0`, com gatilho vazio ou de grupo, ou um erro de acesso. Um erro aqui explicaria o plano B do `bridge/` antigo ([parte 4](4-windows-pasta-inicializar-chave-run-e-tarefa.md)).
- **A tarefa-b:** "registrada", com o gatilho do próprio usuário.
- **As opções das duas tarefas:** `true`, `true` e `PT72H`. Se vierem vazias, o Windows usa o padrão do esquema. Se vierem `false` ou outro limite, a inferência da parte 4 cai.

**W3. Depois de entrar de novo.**

```powershell
$d = (Get-ChildItem $env:TEMP -Directory -Filter "ponte-w1-*" | Sort-Object CreationTime | Select-Object -Last 1).FullName
Get-Content (Join-Path $d "ponte.log")
$inicio = [datetime](Get-Content (Join-Path $d "inicio.txt"))
foreach ($log in "Microsoft-Windows-CodeIntegrity/Operational", "Microsoft-Windows-AppLocker/MSI and Script") {
  try { Get-WinEvent -FilterHashtable @{ LogName = $log; StartTime = $inicio; Id = 3076, 3077, 8028, 8029, 8036, 8037 } -ErrorAction Stop | Format-List TimeCreated, Id, Message }
  catch { "$log : $($_.Exception.Message)" } }
```

Espera-se, além da linha `manual`, uma linha para cada caminho que funcionou (`inicializar`, `run`, `tarefa-a`, `tarefa-b`), com a hora perto da entrada na sessão. Se faltar uma linha, aquele caminho não rodou. Espera-se também "No events were found" nos dois logs, mesmo com o Controle Inteligente em 1. Um 3077 com `pythonw.exe` derruba a inferência da [parte 5](5-windows-smartscreen-sac-e-defender.md). Se um log der "acesso negado", anote e siga.

**W4. A marca da internet e um `.exe` sem assinatura.**

```powershell
$d = (Get-ChildItem $env:TEMP -Directory -Filter "ponte-w1-*" | Sort-Object CreationTime | Select-Object -Last 1).FullName
function Fluxos($f) { (Get-Item $f -Stream * | Select-Object -ExpandProperty Stream) -join ", " }
"zip baixado pelo PowerShell: " + (Fluxos (Join-Path $d "python-embed.zip"))
"pythonw.exe extraido pelo Expand-Archive: " + (Fluxos (Join-Path $d "py\pythonw.exe"))
# um zip com a marca, aberto pelo zipfile do Python, como o Anki instala complementos
Copy-Item (Join-Path $d "python-embed.zip") (Join-Path $d "marcado.zip")
Set-Content (Join-Path $d "marcado.zip") -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"
& (Join-Path $d "py\python.exe") -I -c "import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extract('python.exe', sys.argv[2])" (Join-Path $d "marcado.zip") (Join-Path $d "extraido")
"zip marcado: " + (Fluxos (Join-Path $d "marcado.zip"))
"extraido dele pelo zipfile: " + (Fluxos (Join-Path $d "extraido\python.exe"))
# um .exe nosso, sem assinatura
$exe = Join-Path $d "ponte-teste.exe"
Add-Type -OutputType ConsoleApplication -OutputAssembly $exe -TypeDefinition 'public static class P { public static void Main() { System.IO.File.AppendAllText(System.IO.Path.Combine(System.AppDomain.CurrentDomain.BaseDirectory, "exe.log"), System.DateTime.Now.ToString("o") + "\n"); } }'
"assinatura: " + (Get-AuthenticodeSignature $exe).Status
try { Start-Process $exe -Wait -ErrorAction Stop } catch { "ERRO: $($_.Exception.Message)" }
"rodou sem a marca: " + (Test-Path (Join-Path $d "exe.log"))
Set-Content $exe -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3"
explorer.exe $d
```

Depois do bloco, dê dois cliques em `ponte-teste.exe` na janela do Explorer que abriu. Capture o que aparecer. **Não clique em "Executar assim mesmo".** Feche o aviso.

O que se espera:

- **"extraido dele pelo zipfile":** só `:$DATA`, sem `Zone.Identifier`. Se vier `Zone.Identifier`, a inferência das partes 2 e 5 sobre o que o nosso código grava cai.
- **As duas primeiras linhas:** são só para registro. As páginas lidas não dizem se o `Invoke-WebRequest` e o `Expand-Archive` marcam.
- **"assinatura":** `NotSigned`.
- **"rodou sem a marca":** `True` com o Controle Inteligente em 0 ou 2. Com ele em 1, espera-se um bloqueio e um evento 3077. Rode W3 de novo para ver.
- **Com a marca:** espera-se *"Windows protected your PC"*, ou "O Windows protegeu o computador" em português. Se nada aparecer, confira em **Segurança do Windows > Controle de aplicativos e do navegador > Proteção baseada em reputação** se o SmartScreen está ligado, e anote.

**W5. Desfazer tudo e conferir.**

```powershell
Remove-Item (Join-Path ([Environment]::GetFolderPath("Startup")) "Ponte teste W2.lnk") -ErrorAction SilentlyContinue
Remove-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "PonteTesteW2" -ErrorAction SilentlyContinue
foreach ($n in "PonteTesteW2a", "PonteTesteW2b") { schtasks /Delete /TN $n /F 2>$null | Out-Null }
Get-ChildItem $env:TEMP -Directory -Filter "ponte-w1-*" | Remove-Item -Recurse -Force
"atalho ainda existe: " + (Test-Path (Join-Path ([Environment]::GetFolderPath("Startup")) "Ponte teste W2.lnk"))
"chave Run ainda existe: " + [bool](Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "PonteTesteW2" -ErrorAction SilentlyContinue)
"tarefas ainda existem: " + [bool](Get-ScheduledTask -ErrorAction SilentlyContinue | Where-Object { $_.TaskName -like "PonteTesteW2*" })
"pastas ainda existem: " + [bool](Get-ChildItem $env:TEMP -Directory -Filter "ponte-w1-*")
```

Espera-se `False` nas quatro linhas.
