# 1. Mac: o agente de login, o aviso e o nome que aparece

Parte da pesquisa [O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](../ponte-avisos-do-sistema.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

## O que existe hoje no repo

O complemento já cria um agente de login no Mac, em `complemento/item_de_login.py`:

- o rótulo é `com.perpetualminer.abrir-o-anki`;
- o arquivo vai para `~/Library/LaunchAgents`;
- a função `_plist_do_mac` grava só três chaves: `Label`, `ProgramArguments` e `RunAtLoad`;
- o programa é o `/usr/bin/open` da Apple, que abre o Anki (`["/usr/bin/open", <app>]` ou `["/usr/bin/open", "-a", "Anki"]`);
- não há `AssociatedBundleIdentifiers` nem `ProcessType`.

Uma Ponte pelo mesmo caminho seria outro `.plist` em `~/Library/LaunchAgents`, com `ProgramArguments` apontando para um Python e para o `.py` da Ponte.

## A pessoa vê a Ponte, pague-se o que pagar

A página da Apple "Updating helper executables from earlier versions of macOS" diz: *"Every app that supports a `LoginItem`, `LaunchAgent`, or `LaunchDaemon` has a corresponding switch in the Login Items panel in System Settings."* A pessoa usa esse interruptor para deixar, ou não, o programa rodar quando entra no Mac.

O guia do usuário do macOS mostra onde fica o painel: **System Settings > General > Login Items & Extensions**. Ele tem duas listas:

- **Open at Login**: apps, documentos e pastas que abrem no login;
- **App Background Activity**: *"Allow apps to perform tasks when the app isn't open, such as checking for software updates or syncing data."* Um agente de login como a Ponte fica aqui.

O guia de implantação da Apple ("Manage login items and background tasks on Mac", publicado em 2025-12-17) diz que, do macOS 13 em diante, a estrutura nova *"is used to create transparency to the user when you configure login items, launch agents, and launch daemons on a Mac"*. O mesmo guia descreve a notificação dos itens gerenciados por empresa (MDM): uma só notificação, que a pessoa pode adiar por um dia ou uma semana.

**Não provado: o texto exato da notificação** que um Mac sem MDM mostra quando um agente novo aparece. Nenhuma página da Apple lida o transcreve, e o fórum da Apple não abre sem JavaScript. Fica para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132).

Conclusão: nenhum certificado e nenhum valor esconde a Ponte dessa lista. O dinheiro só muda **o nome** que aparece ali.

## O nome que aparece

A mesma página da Apple dá três regras para um `.plist` "antigo", isto é, gravado em `~/Library/LaunchAgents` e não registrado pelo `SMAppService`:

1. Com a chave `AssociatedBundleIdentifiers`, o painel associa o agente ao app indicado e mostra o nome do app. Mas *"The Team Identifier of the `Program` or `ProgramArguments` executable in the legacy property list must match that of the app bundle"*.
2. Sem essa chave, *"System Settings displays the organization name in the app's signing certificate"*.
3. Se o sistema não consegue atribuir o agente a um app e o executável não é assinado, *"System Settings displays the executable name from the `Program` or `ProgramArguments` key"*.

Aplicando as regras aos caminhos possíveis. É uma **inferência do texto**, e está **não provada** no Mac:

| O que o `.plist` roda | Assinado por | Nome esperado no painel |
|---|---|---|
| o `python3.13` de dentro do Anki 26.11 (`Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/bin/python3.13`) | "Developer ID Application: Anki Software LLC (ZL66D3NMZM)" | "Anki Software LLC" |
| o mesmo, com `AssociatedBundleIdentifiers` = `net.ankiweb.anki` | o Team ID do `python3.13` (ZL66D3NMZM) é o mesmo do `Anki.app` | "Anki" |
| um programa nosso assinado com Developer ID de pessoa física | o nome legal do dono | o nome legal do dono, ou o nome do app com `SMAppService` |
| um programa nosso sem assinatura de verdade (só ad hoc) | ninguém | o nome do executável |
| o item de hoje do complemento, `/usr/bin/open` | a Apple | **não provado**: a regra não diz o que acontece com um binário do próprio sistema |

A assinatura do `python3.13` do Anki foi lida no DMG oficial do Anki 26.11 ([apêndice, Experimento 2](apendice-os-experimentos.md)).

Duas observações sobre a tabela:

- **"Anki" ou "Anki Software LLC" não é o nome da Ponte.** A pessoa pode achar que é do Anki e desligar, ou deixar ligado sem saber o que é. O dono pediu que a pessoa não precise saber que a Ponte existe; nesse sentido, os dois nomes servem. Mas eles atribuem a Ponte a quem não a fez. Se isso é aceitável é uma decisão do dono, e não desta pesquisa.
- **O nome legal da pessoa física.** Na adesão ao Apple Developer Program como pessoa física, a Apple pede o nome legal, que vira o nome de vendedor. Que esse mesmo nome vai no certificado Developer ID, e daí no painel de todos os Macs, é inferência: o certificado do Anki traz o nome da empresa, "Anki Software LLC". Não foi visto um certificado de pessoa física.

## Registrar pelo `SMAppService` em vez de gravar o `.plist`

Do macOS 13 em diante, a Apple recomenda pôr o `.plist` dentro do app, em `Contents/Library/LaunchAgents`, com `BundleProgram` no lugar de `Program`, e registrar com `SMAppService`. Assim o agente se associa sozinho ao app no painel. Segundo a documentação de `register()`:

- um `LaunchAgent` registrado assim *"is immediately bootstrapped and may begin running"*, e sobe de novo a cada login;
- se a pessoa não aprovou, o retorno é `kSMErrorLaunchDeniedByUser`;
- o estado `requiresApproval` quer dizer que a pessoa precisa ir aos Ajustes.

Esse caminho exige **um app nosso** (um bundle `.app` assinado), e não serve para um `.py` solto rodado pelo Python do Anki. Para o caminho sem app, o app pode consultar `statusForLegacyPlist(at:)` e saber se a pessoa desligou o agente.

## Quem inicia a Ponte importa no macOS 26

O mesmo guia de implantação traz uma nota:

> *"On Mac computers with macOS 26 or later, if background tasks are started by an app and remain active after a user quits the app, the user is prompted to allow or not allow the background tasks to remain active."*

Disso se infere que, se o complemento iniciar a Ponte como processo filho do Anki e a pessoa fechar o Anki, o macOS 26 ou mais novo pode perguntar se ela continua. Se a Ponte for iniciada pelo `launchd`, no login ou por `launchctl`, ela não é "started by an app". A inferência é **não provada**. Fica para a prova no Mac.

## Rede local

A Ponte escuta em `127.0.0.1`. A nota técnica TN3179 da Apple diz três coisas que valem aqui:

- "rede local" é a rede de uma interface com broadcast, como Wi-Fi e Ethernet;
- *"Listening for and accepting incoming TCP connections"* não exige a permissão de rede local;
- a isenção automática vale para daemons do `launchd`, mas *"doesn't apply to `launchd` agents"*. Um agente instalado fora do `SMAppService` deve usar `AssociatedBundleIdentifiers` para o macOS saber quem é o responsável.

A Ponte só aceita conexões e só fala com `127.0.0.1`, que não é uma interface com broadcast. Pelo texto, ela **não dispara o pedido de rede local**. É inferência, **não provada** no Mac.

## Ferramentas para a prova no Mac

O guia de implantação cita três ferramentas que a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132) pode usar:

- `sfltool dumpbtm` lista os itens de login e de segundo plano;
- `sfltool resetbtm` apaga esse registro. O guia recomenda reiniciar depois;
- `log stream --predicate "subsystem = 'com.apple.backgroundtaskmanagement'"` mostra a atividade.

## Manter vivo

A página de manual `launchd.plist(5)` (launchd-842.1.4) diz que `KeepAlive` é falso por padrão. Com `KeepAlive` = `{SuccessfulExit = false}`, o `launchd` reinicia o programa quando ele sai com erro. É o equivalente, no Mac, do vigia de 3 em 3 minutos que o `bridge/` antigo do Windows tinha (veja a [parte 4](4-windows-pasta-inicializar-chave-run-e-tarefa.md)). A mesma página avisa que, com `KeepAlive`, um programa que sai rápido e muitas vezes tem os reinícios contidos pelo `launchd`.

A versão da página lida não tem uma entrada para `AssociatedBundleIdentifiers`, embora a TN3179 mande procurar a chave nela. A chave está documentada só na página "Updating helper executables".
