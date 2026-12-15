# 1. Abrir o Anki sem roubar a tela

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). Tudo foi lido em 2026-12-15.

Nada desta parte foi medido num Mac nem num Windows de verdade. Os Experimentos da VPS rodam sem tela (`QT_QPA_PLATFORM=offscreen`), onde não existe app da frente nem foco. O que segue foi lido no código e na documentação. Por isso a conclusão de cada sistema está **não provada**, e os roteiros de medição estão na [parte 8](8-nao-provado-e-roteiros-do-mac-e-do-windows.md).

## O que puxa o Anki para a frente

Três coisas puxam o Anki para a frente. Nenhuma depende de como ele foi aberto.

1. **O Qt, ao terminar de abrir (só no Mac).** O `applicationDidFinishLaunching` do Qt, quando o app não está ativo, chama `activateIgnoringOtherApps:YES`. O comentário do código diz que é *"to avoid launching behind the terminal"*. No macOS 14 (Sonoma) e depois, ele também chama `activateWithOptions:NSApplicationActivateAllWindows`. Nada disso roda se a variável de ambiente `QT_MAC_DISABLE_FOREGROUND_APPLICATION_TRANSFORM` não estiver vazia.
   - Fonte: qtbase 6.11.2, `src/plugins/platforms/cocoa/qcocoaapplicationdelegate.mm:164-193`.
   - No qtbase 6.6.2, nas linhas 191-213, é a mesma coisa, mas a segunda ativação roda em qualquer versão do macOS.
   - O instalador do Anki 26.11 usa `aqt[qt,audio]` (`qt/tools/build_installer.py:166`), e o extra `qt` fixa `pyqt6-qt6==6.11.2` (`qt/pyproject.toml:35-40`).
   - O Anki 24.11 do Mac fixa o Qt 6.6.2 (`python/requirements.qt6_mac.txt`). O 24.11 é a versão que estava instalada no Mac do dono no dia: a sonda `pesq1123-conferir` leu isso às 2026-12-15T05:25:52Z, no macOS 15.6.1.
2. **O próprio Anki, ao abrir o perfil.** O `loadProfile` chama `self.show()`, `self.activateWindow()` e `self.raise_()`. O comentário do código diz *"show and raise window for osx"*. Isso está em `qt/aqt/main.py:513-516` do 26.11 e é igual no 24.11.
   - **No Mac**, o `QCocoaWindow::raise()` chama `orderFront` e depois `[NSApp activateIgnoringOtherApps:YES]`, a não ser que `QT_MAC_SET_RAISE_PROCESS=0` (qtbase 6.11.2, `qcocoawindow.mm:1094-1113`; 6.6.2, `qcocoawindow.mm:1010-1029`).
   - **No Windows**, o `activateWindow()` vira `requestActivateWindow`, que chama `SetForegroundWindow` (qtbase 6.11.2, `src/plugins/platforms/windows/qwindowswindow.cpp:3136-3149`).
3. **A tela de perfis**, quando aparece, faz `show`, `activateWindow` e `raise_` (`qt/aqt/main.py:343-345`). A [parte 2](2-o-perfil-certo-e-a-instancia-unica.md) mostra como evitá-la.

## No Mac

O `man open` do Mac do dono (macOS 15.6.1) traz estas opções:

| Opção | O que o `man open` diz |
|---|---|
| `-g` | *"Do not bring the application to the foreground."* |
| `-j` | *"Launches the app hidden."* |
| `-n` | *"Open a new instance of the application(s) even if one is already running."* |
| `--env VAR` | *"Adds VAR to the environment of the launched application."* |
| `--args` | passa o resto ao `main()` do app |

Na API, os equivalentes são `NSWorkspace.OpenConfiguration.activates` (padrão `true`) e `hides` (padrão `false`), na documentação da Apple. A Apple também diz que `activate(ignoringOtherApps:)` está obsoleto no macOS 27.0, com *"Use NSApplication method activate() instead"*. O `activate()` do macOS 14 é cooperativo: *"calling this method doesn't guarantee app activation"*.

**O que isso quer dizer.** O `-g` só pede ao `open` que não ative o app. Depois disso o próprio Qt ativa o Anki duas vezes: ao terminar de abrir (1) e no `raise_()` do perfil (2). Então `open -g` sozinho, ou `-g -j`, provavelmente não basta. Isso é **inferência do código, não provada**. Quanto o `activateIgnoringOtherApps` ainda vale no macOS 15, a documentação não diz.

**O candidato:**

```sh
/usr/bin/open -g -j -a "<Anki.app>" \
  --env QT_MAC_DISABLE_FOREGROUND_APPLICATION_TRANSFORM=1 --env QT_MAC_SET_RAISE_PROCESS=0 \
  --args -p "<perfil marcado>"
```

- `-g -j` diz ao sistema para não ativar e para esconder.
- As duas variáveis desligam as duas ativações do Qt.
- Sem `-n`: a Ponte só abre o Anki quando ele não está rodando, e o `--args` só chega a um Anki novo.
- O que a pessoa deveria ver é o ícone do Anki aparecer no Dock, sem janela e sem o Anki ir para a frente. Isso é **não provado**.
- O abridor de hoje não passa nada disso: só `"$ABRIR" -a "$ANKI" --args -p "$PERFIL"` (`complemento/abridor.py:181-188`).

O roteiro `experimentos/medir-no-mac.py` mede quatro jeitos: `-n -g`, `-n -g` com as duas variáveis, `-n -g -j` com as duas variáveis, e `-n -g -j`. Ele anota a cada 0,25 s o app da frente (`lsappinfo front`) e se o Anki está escondido. Ele usa `-n` só porque abre com uma base descartável (`-b`). Ele foi tentado quatro vezes neste dia e **parou as quatro** na proteção de uso do Mac ("alguém usou o Mac há menos de 120 s"), com ociosidade de 116,4 s, 17,9 s, 24,0 s e 0,5 s. Nada foi aberto no Mac.

## No Windows

**A janela minimizada de hoje também rouba o foco.** O abridor e o conserto do Windows abrem o Anki com `Start-Process` sem `-WindowStyle` (`complemento/conserto_do_anki_windows.py:10-21`). No código do PowerShell (`src/Microsoft.PowerShell.Commands.Management/commands/management/Process.cs`, commit `f5f6a4bc`), `WindowStyle` vale `Normal` por padrão (l.1801). O caminho por `CreateProcess` traduz `Normal` → 1, `Minimized` → 2, `Maximized` → 3 e `Hidden` → 0 (l.2470-2500). O caminho por `ShellExecute` do .NET Framework, que é o do Windows PowerShell 5.1, faz o mesmo (`referencesource`, `System/services/monitoring/system/diagnosticts/Process.cs:2217-2229`). Na tabela do `ShowWindow`:

| Valor | O que a Microsoft diz |
|---|---|
| `SW_SHOWNORMAL` (1) | *"Activates and displays a window."* |
| `SW_SHOWMINIMIZED` (2) | *"Activates the window and displays it as a minimized window."* |
| `SW_SHOWMINNOACTIVE` (7) | *"similar to SW_SHOWMINIMIZED, except the window is not activated."* |

Então `Start-Process -WindowStyle Minimized` ativa a janela, do mesmo jeito que o padrão. O `ProcessWindowStyle` só tem `Normal`, `Hidden`, `Minimized` e `Maximized`, e nenhum deles dá o 7. O código do Windows PowerShell 5.1 não é público. O que vale para ele foi inferido do código do PowerShell 7 e do .NET Framework.

**Só o `CreateProcess` com `STARTUPINFO` dá "minimizado sem foco".** É preciso `dwFlags = STARTF_USESHOWWINDOW` e `wShowWindow = SW_SHOWMINNOACTIVE` (7). O `ShowWindow` da Microsoft explica por quê: *"This parameter is ignored the first time an application calls ShowWindow, if the program that launched the application provides a STARTUPINFO structure."* A primeira janela que o Anki mostra, então, sai minimizada e sem foco, seja qual for o valor que o Qt pede (o Qt pede `SW_SHOWNORMAL`, em `qwindowswindow.cpp:1984-2027`).

- Em Python, é o `subprocess.STARTUPINFO(dwFlags=STARTF_USESHOWWINDOW, wShowWindow=7)` (CPython, `Doc/library/subprocess.rst:985-1030, 1094-1097`). A linguagem da Ponte ainda está aberta em [Pesquisa: com que Python a Ponte roda fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1120).
- O Anki 26.11 do Windows é um executável do Briefcase que roda o Python **dentro do mesmo processo**: o `Main.cpp` do modelo `ankitects/briefcase-windows-VisualStudio-template` (commit `0c95589a`, o que o 26.11 fixa) chama `Py_InitializeFromConfig` e roda o módulo do app (l.184, l.255-275), sem `CreateProcess`. Então o `STARTUPINFO` chega ao processo que mostra a janela.
- As tags 25.09.4 e 26.05 ainda têm o launcher do `uv` (`qt/launcher`), que roda o Anki em outro processo. Com ele, o `STARTUPINFO` não chegaria ao Anki. O launcher foi tirado pelo PR do Anki *"feat: Remove the uv launcher and old packaging code"*, juntado em 2026-06-17 (merge `0d7b3fdd`), e a tag 26.08.1 já não o tem.

**Mesmo assim o botão pode piscar na barra de tarefas.** Depois de mostrar a janela, o `loadProfile` chama `activateWindow()`, que vira `SetForegroundWindow`. A Microsoft diz que um processo só passa para a frente se, entre outras condições, *"The calling process was started by the foreground process"* ou *"received the last input event"*. Senão, *"Windows flashes the taskbar button of the window to notify the user"*. Uma Ponte que roda sem janela não é o processo da frente. O esperado, então, é um botão novo do Anki na barra de tarefas, minimizado, talvez piscando. Isso está **não provado**. Quanto ao `SetForegroundWindow` numa janela minimizada, a documentação lida não diz se ele a restaura.

**O aviso de "sincronização concluída" pode aparecer por cima.** O `tooltip` do Anki é uma janela do tipo `ToolTip` (`qt/aqt/utils.py:1061-1100`). O Qt mostra janelas `ToolTip` com `SW_SHOWNOACTIVATE`, sem ativar, mas visíveis (`qwindowswindow.cpp:2017-2022`). A posição sai da geometria da janela principal (`aw.mapToGlobal`). Com o Anki minimizado, o balão amarelo "Sincronização da coleção concluída." pode aparecer por 3 s sobre o que a pessoa faz. É **inferência, não provada**, e está no roteiro do Windows.

## O que fica igual nos dois

- **A caixa "Verificando..." não aparece com o Anki em segundo plano.** A barra de progresso só se mostra depois de 100 ms (`immediate`) ou 600 ms, e é adiada enquanto `focusWindow()` for `None`. O comentário do código diz *"if no window is focused (eg app is minimized), defer display"* (`qt/aqt/progress.py:171, 317-324`; 24.11: `progress.py:318-319`). Num Anki escondido ou minimizado sem foco, a sincronização e o backup rodam sem a caixa. O que a pessoa vê **se o Anki ganha foco** está na [parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md).
- **Uma pergunta modal fica escondida.** É o caso do conflito de sincronização, do aviso de relógio errado e do aviso de atualização. A Ponte precisa notar quando o Anki parou numa pergunta e trazê-lo para a frente ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)).
