# 4. Windows: a pasta Inicializar, a chave `Run` e a tarefa agendada

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

## O que o repo já fez

**Hoje.** O complemento grava um atalho `Anki (PerpetualMiner).lnk` na pasta Inicializar da pessoa (`%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup`). O código é `complemento/item_de_login.py`. O atalho abre o `anki.exe` e é montado byte a byte pelo próprio código, sem PowerShell, sem COM e sem VBScript. Ele não grava argumentos: os flags do cabeçalho não incluem o de argumentos. Uma Ponte do tipo `pythonw.exe ponte.py` precisaria desse campo.

**Antes.** O `bridge/` antigo foi aposentado no commit `2f3cadc0`. O arquivo é `bridge/install_autostart.py`, lido em `2f3cadc0^`. Ele tentava três caminhos, nesta ordem:

1. **Uma tarefa agendada** `PerpetualMinerAnkiBridge`, com `schtasks /Create /SC ONLOGON /RL LIMITED`.
2. **Se a tarefa falhasse,** a chave `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, com a mensagem *"Aviso: Agendador de Tarefas indisponivel ({details}); usando inicializacao por HKCU Run."*
3. **Se a chave falhasse,** um `perpetualminer-anki-bridge.cmd` na pasta Inicializar.

Além disso, ele criava uma segunda tarefa, `PerpetualMinerAnkiBridgeWatchdog`, com `/SC MINUTE /MO 3`. A explicação no próprio código: *"se o bridge morrer (reboot, crash, kill, fast-startup), ele volta sozinho dentro do intervalo. Esta e a causa-raiz #1 do 'Anki Bridge Offline' recorrente."*

O comando de todos os caminhos era `wscript.exe start_bridge_hidden.vbs`. O `.vbs` rodava o `python.exe` com `WScript.Shell.Run ..., 0, False`, isto é, com a janela escondida. O código preferia o `python.exe` ao `pythonw.exe`.

O que isso ensina para a Ponte:

- **O plano B existia porque a tarefa falhava em alguns PCs.** O código não registra em quais nem por quê. Veja o "não provado" abaixo.
- **O `.vbs` existia só para esconder a janela do console.** O `python.exe` é um programa de console. O cabeçalho PE dele tem subsistema 3, *"Windows character subsystem"*, segundo a especificação PE da Microsoft. O `pythonw.exe` tem subsistema 2, *"Windows graphical user interface (GUI) subsystem"*. Os dois foram conferidos no Python 3.13.17 embutível ([apêndice, Experimento 4](apendice-os-experimentos.md)). A inferência é que rodar o `pythonw.exe` direto dispensa o `.vbs`. Que ele não abre janela nenhuma está **não provado**: fica para o [roteiro](7-nao-provado-e-roteiro-do-windows.md) (W2 e W3).
- **O VBScript está saindo do Windows.** A página de recursos descontinuados da Microsoft diz *"VBScript is deprecated"*, desde outubro de 2023. Ele vai virar um recurso opcional e depois ser removido. O "bloqueio à primeira vista" do Defender também confere na nuvem arquivos `.vbs` vindos da internet ([parte 5](5-windows-smartscreen-sac-e-defender.md)).

## Os três caminhos, lado a lado

| | Pasta Inicializar (`.lnk`) | Chave `HKCU\...\Run` | Tarefa agendada no logon |
|---|---|---|---|
| Precisa de administrador | não | não | não, para tarefa do próprio usuário com `LIMITED`; **não provado** com `/sc ONLOGON` |
| Onde a pessoa vê e desliga | **Settings > Apps > Startup** e Gerenciador de Tarefas, aba **Startup apps** (Microsoft: *"Any applications that are registered in Windows with a startup task can be configured from Settings or from Task Manager"*) | os mesmos dois lugares (**não provado**: a página não lista de onde o Windows tira a lista) | no **Agendador de Tarefas**. Se aparece em **Startup**, está **não provado** |
| Nome e editor mostrados | **não provado**. O recurso de versão do `pythonw.exe` 3.13.17 traz a descrição "Python" e a empresa "Python Software Foundation" | igual, **não provado** | o nome que a gente der à tarefa |
| Aviso de "novo app na inicialização" | **não provado** (veja abaixo) | **não provado** | **não provado** |
| Atraso | não documentado | *"The system does not provide guarantees about how promptly the programs in the Run key are run"*, e o sistema pode atrasá-los | sobe no logon. A ordem com os outros não foi lida |
| Limites | nenhum lido | linha de comando de até 260 caracteres; ordem indeterminada; ignorada no Modo de Segurança | a página do `schtasks` se contradiz sobre de quem é o logon (veja abaixo). `/ru` fica como o usuário atual por padrão. `/it` roda só quando o usuário da tarefa está logado |
| Reiniciar se cair | não | não | pode, com uma tarefa vigia ou com as opções de reinício da tarefa (estas não foram lidas) |
| Derruba por conta própria | não | não | **sim, com os valores padrão**: não sobe na bateria, cai ao ir para a bateria e cai depois de 72 horas (veja abaixo) |

A página de suporte "Configure startup applications in Windows" mostra cinco níveis de "impacto na inicialização":

- **None**: o app está desligado;
- **Not Measured**: sem dados para medir;
- **Low**: menos de 300 ms de CPU e menos de 292 KB de disco;
- **Medium** e **High**.

A página não fala de notificação.

## A tarefa agendada e o usuário comum

A página "Task Security Contexts" da Microsoft diz duas coisas:

- *"From a low privilege process, you cannot register a task with the RunLevel property equal to TASK_RUNLEVEL_HIGHEST, but you can register a task with the RunLevel property equal to TASK_RUNLEVEL_LUA."*
- A partir de um processo sem privilégio, *"You are not allowed to register the task as Builtin/Administrator, Local System, or for a group."*

A página de `schtasks /create` diz duas coisas diferentes sobre `ONLOGON`:

- na lista de tipos (linha 79 do texto salvo): *"Specifies that the task runs whenever a user (any user) logs on."*
- na descrição do `/sc` (linha 126): *"Specifies that the task runs when the user specified by the /ru parameter logs on."*

A página do `LogonTrigger` diz que, para disparar com qualquer membro de um grupo, deixa-se o `UserId` vazio e usa-se um grupo.

A inferência é esta: se o `schtasks /create /sc ONLOGON` sem `/ru` cria um gatilho "qualquer usuário", um usuário comum não pode registrá-lo, porque não pode registrar tarefa "for a group". Isso explicaria as falhas que levaram ao plano B do `bridge/` antigo. Um gatilho de logon só do usuário atual deveria passar. As duas coisas são **não provadas**. O [roteiro](7-nao-provado-e-roteiro-do-windows.md) W2 testa as duas formas, sem administrador.

## A tarefa agendada derruba um programa que fica de pé

Três páginas da Microsoft sobre as opções de uma tarefa (`TaskSettings`, atualizadas em 2020-12-11) dão os valores padrão:

- `DisallowStartIfOnBatteries`: *"If True, the task will not be started if the computer is running on batteries. […] The default is True."*
- `StopIfGoingOnBatteries`: *"If True, the property indicates that the task will be stopped if the computer is going onto batteries. […] The default is True."*
- `ExecutionTimeLimit`: *"By default, a task will be stopped 72 hours after it starts to run."*

A Ponte fica de pé o tempo todo. Se a ação da tarefa for o próprio `pythonw.exe` da Ponte, os valores padrão fazem três coisas num notebook:

- ela não sobe se o logon for na bateria;
- ela cai ao tirar o carregador;
- ela cai sozinha depois de 3 dias ligada.

O `bridge/` antigo criava as tarefas com `schtasks /Create` sem XML e sem mudar essas opções (veja "O que o repo já fez"). Nele, a ação era o `wscript.exe`, que iniciava o Python e saía na hora, então a tarefa terminava em segundos. Se o Agendador derrubava também o Python que ficou, não foi lido. A parte "não sobe na bateria" valeria para ele de qualquer jeito, e valeria também para o vigia de 3 em 3 minutos, que era outra tarefa. A inferência é que isso explica parte do "Anki Bridge Offline" recorrente em notebooks. Está **não provado**, porque as páginas falam do objeto de script e não foi lido se o `schtasks /create` aplica os mesmos padrões. O [roteiro](7-nao-provado-e-roteiro-do-windows.md) W2 lê o XML da tarefa criada e tira a dúvida. Se a Ponte usar uma tarefa, as três opções precisam ser mudadas de propósito.

A pasta Inicializar e a chave `Run` não têm essas opções.

## O aviso de "novo app na inicialização"

Nenhuma página da Microsoft lida documenta uma notificação quando um app entra na lista de inicialização. A página "Configure startup applications" não menciona notificação. A busca do Microsoft Learn por "Startup App Notification" não achou nada. A busca do blog do Windows Insider por "startup app notification" trouxe 12 anúncios de 2023 a 2026. Nenhum fala de uma notificação quando um app entra na inicialização. Eles só trazem correções na página de apps de inicialização e no Gerenciador de Tarefas, e um comando do Copilot para mostrar essa página. Se essa notificação existe, se vem ligada e com que texto, está **não provado**. O [roteiro](7-nao-provado-e-roteiro-do-windows.md) W2 olha isso.

## A lista dos ataques

O catálogo MITRE ATT&CK lista exatamente esses caminhos como técnicas de persistência de malware:

- T1547.001, para a chave `Run` e a pasta Inicializar (versão 2.1, de 2026-11-04);
- T1053.005, para a tarefa agendada (versão 1.8, de 2026-05-12);
- T1543.001, para o agente de login do Mac (versão 1.5, de 2026-11-04).

O catálogo não diz que o Windows bloqueia esses caminhos. Ele diz que um programa sem assinatura e sem reputação que se põe ali se parece com o que os antivírus procuram. O que o Defender faz com isso está na [parte 5](5-windows-smartscreen-sac-e-defender.md).

## Custo

Os três caminhos custam **R$ 0**. Nenhum deles esconde a Ponte de quem procura: a lista de inicialização e o Agendador de Tarefas são abertos a qualquer pessoa. A tarefa agendada talvez não apareça na lista de **Startup**, mas isso está **não provado**. Se não aparecer, é o caminho mais discreto. Também foi o caminho que precisou de plano B no `bridge/` antigo.
