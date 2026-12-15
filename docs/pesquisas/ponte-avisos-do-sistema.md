# O que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar

Pesquisa do ticket [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121), do [Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118). Só pesquisa: nada foi implementado.

Tudo foi lido em **2026-12-15**, e cada afirmação traz a fonte na parte onde aparece. A lista completa está em [fontes.md](ponte-avisos-do-sistema/fontes.md). As versões lidas foram estas:

- o Anki **26.11**: tag `26.11`, commit `3bd4480`, de 2026-12-09, mais o DMG do Mac e o MSI do Windows dessa release;
- o Anki no `main` de 2026-12-14, commit `90581f5`, por causa do [PR #5859](https://github.com/ankitects/anki/pull/5859), que muda o Python que o Anki traz;
- o Python embutível **3.13.17** da Python Software Foundation, para Windows;
- o manual `launchd.plist(5)` do `launchd-842.1.4` da Apple.

Os preços em reais usam a PTAX de venda de 2026-12-14 (US$ 1 = R$ 5,7686; € 1 = R$ 6,1961). O valor no cartão será maior, por causa do IOF. Os preços servem para a segunda metade da decisão 2 do dono, o instalador assinado, se ela voltar.

Os experimentos rodaram na VPS (Linux). Eles baixaram e conferiram o DMG e o MSI oficiais do Anki 26.11 e o Python embutível, leram as assinaturas e os cabeçalhos dos executáveis, e buscaram no código do Anki ([apêndice](ponte-avisos-do-sistema/apendice-os-experimentos.md)). Nenhum dado do dono foi usado. O Mac e o PC com Windows não foram usados. O que só eles provam está marcado **não provado**. O Mac fica para a [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132), e o Windows tem um [roteiro para o chief](ponte-avisos-do-sistema/7-nao-provado-e-roteiro-do-windows.md).

## Resposta curta

1. **Nenhum dinheiro esconde a Ponte.**
   - **No Mac**, do macOS 13 em diante, todo agente de login ganha uma notificação ao ser gravado e uma linha com interruptor em **System Settings > General > Login Items & Extensions > App Background Activity**. Isso vale para qualquer programa, assinado ou não, pago ou não.
   - **No Windows**, o atalho na pasta Inicializar e a chave `Run` aparecem em **Configurações > Aplicativos > Inicialização**, com interruptor.
   - O dinheiro só muda **o nome** que aparece nessas listas, e evita os avisos que um **executável nosso** ganharia ([parte 1](ponte-avisos-do-sistema/1-mac-o-item-de-login-e-o-nome.md) e [parte 4](ponte-avisos-do-sistema/4-windows-pasta-inicializar-chave-run-e-tarefa.md)).
2. **O caminho sem aviso assustador custa R$ 0: um `.py` rodado por um Python já assinado por outra pessoa.**
   - No Mac é o `python3.13` de dentro do `Anki.app`, assinado e notarizado pela Anki Software LLC.
   - No Windows é o `pythonw.exe` do Python embutível, assinado pela Python Software Foundation. O Anki 26.11 para Windows **não traz `python.exe`**; o PR #5859 passa a trazer, numa versão depois da 26.11 ([parte 5](ponte-avisos-do-sistema/5-windows-smartscreen-sac-e-defender.md)).
   - O `.py` não é o que a Gatekeeper, o SmartScreen e o Controle Inteligente de Aplicativos conferem. Os arquivos que o nosso código grava não recebem a marca de "baixado da internet". As duas coisas são inferência do texto da Apple e da Microsoft, **não provadas** nas máquinas.
3. **Um executável nosso sem assinatura é a pior escolha no Windows.** O Controle Inteligente de Aplicativos o bloqueia, sem exceção possível para um app. O próprio Anki passou por isso e hoje assina os 359 arquivos executáveis e bibliotecas do instalador ([parte 5](ponte-avisos-do-sistema/5-windows-smartscreen-sac-e-defender.md)). No Mac, um executável nosso só com assinatura ad hoc roda se não tiver quarentena, e fica bloqueado até **Open Anyway** se vier de um download ([parte 2](ponte-avisos-do-sistema/2-mac-gatekeeper-quarentena-e-notarizacao.md)).
4. **Com assinatura, o nome que aparece é o nome legal do dono.** Isso vale para o Developer ID de pessoa física da Apple e para todo certificado individual de Windows. A exceção é a SignPath Foundation, que é grátis para código aberto e põe o nome dela. Nenhum certificado compra reputação imediata no SmartScreen: são *"several weeks and hundreds of clean installs"* ([parte 6](ponte-avisos-do-sistema/6-assinaturas-e-precos.md)).
5. **Para uma pessoa física no Brasil, o Artifact Signing da Microsoft (o que o Anki usa) está fechado.** Pessoas físicas precisam estar nos Estados Unidos ou no Canadá, e o Brasil não está na lista de países para empresas. Os certificados de Windows para pessoa física são o Certum Standard e o Certum Open Source, que aceitam dados de pessoa física, e o SSL.com IV e o SSL.com EV Sole Proprietor, que não pedem empresa. Nenhuma dessas páginas fala do país de quem pede. A SignPath Foundation não depende disso, porque o certificado é dela ([parte 6](ponte-avisos-do-sistema/6-assinaturas-e-precos.md)).
6. **Para manter a Ponte de pé:**
   - **Mac:** `KeepAlive` com `SuccessfulExit` = `false` faz o `launchd` subir a Ponte de novo se ela cair. O App Nap é para apps; para um agente, quem decide é o `ProcessType`, e ele não mostra nada à pessoa ([parte 3](ponte-avisos-do-sistema/3-mac-app-nap-e-o-sono.md)).
   - **Windows:** uma tarefa agendada com os valores padrão não sobe na bateria, cai ao ir para a bateria e cai depois de 72 horas. O `bridge/` antigo usava esses padrões ([parte 4](ponte-avisos-do-sistema/4-windows-pasta-inicializar-chave-run-e-tarefa.md)).

### O caminho, o que a pessoa vê, e o custo por ano

| Sistema | Caminho | O que a pessoa vê | Custo por ano |
|---|---|---|---|
| Mac | agente em `~/Library/LaunchAgents` rodando o `.py` pelo `python3.13` do Anki | a notificação de item em segundo plano (texto **não provado**) e uma linha "Anki Software LLC", ou "Anki" com `AssociatedBundleIdentifiers`, com interruptor (inferência). Nenhum alerta da Gatekeeper (inferência). Nenhum pedido de rede local para escutar em `127.0.0.1`, segundo a Apple | **R$ 0** |
| Mac | programa nosso, com Developer ID e notarizado, registrado por `SMAppService` | a mesma notificação e o mesmo interruptor, com o nome do nosso app. Se for baixado, a pergunta da primeira abertura | US$ 99 = **R$ 571,09** |
| Mac | programa nosso, só com assinatura ad hoc | o nome do executável no painel. Se for baixado: bloqueado até **Privacy & Security > Open Anyway** | R$ 0 |
| Windows | `pythonw.exe` do Python embutível rodando o `.py`, por atalho na pasta Inicializar ou pela chave `Run` | uma linha em **Configurações > Aplicativos > Inicialização**, com interruptor (nome e editor **não provados**). Nenhuma notificação de "app novo na inicialização" documentada. Nada do SmartScreen nem do Controle Inteligente (inferência) | **R$ 0** |
| Windows | o mesmo, por tarefa agendada | talvez nada na lista de inicialização (**não provado**). Criar a tarefa como o `bridge/` antigo pode falhar sem administrador (**não provado**). Com os valores padrão, a Ponte não sobe na bateria, cai ao ir para a bateria e cai em 72 horas | R$ 0 |
| Windows | `.exe` nosso sem assinatura | **bloqueado** pelo Controle Inteligente, quando ligado. Se for baixado: *"Windows protected your PC"* e *"Run anyway"*, a cada versão nova. Risco de falso positivo no Defender | R$ 0 |
| Windows | `.exe` nosso assinado por pessoa física | passa pelo Controle Inteligente. Se for baixado: aviso de editor "não reconhecido", com o nome legal do dono, até a reputação vir | Certum Standard: € 209 = **R$ 1.294,98** (1 ano) ou **R$ 865,39** por ano no plano de 3 anos. SSL.com IV com a chave na nuvem: US$ 309 = **R$ 1.782,50**. Certum Open Source, se aceito: € 49 = **R$ 303,61**. SignPath Foundation, se aceito: **R$ 0**, com o nome dela |
| Windows | Artifact Signing da Microsoft | — | US$ 119,88 = R$ 691,54, mas **fechado** para pessoa física no Brasil |

Os dois sistemas juntos, com instalador assinado, vão de **R$ 571,09** (Apple mais SignPath Foundation, se aceito) a **R$ 2.353,59** (Apple mais SSL.com IV com a chave na nuvem) por ano. O caminho sem executável próprio custa **R$ 0** ([parte 6](ponte-avisos-do-sistema/6-assinaturas-e-precos.md)).

## As partes

- [1. Mac: o agente de login, o aviso e o nome que aparece](ponte-avisos-do-sistema/1-mac-o-item-de-login-e-o-nome.md)
- [2. Mac: Gatekeeper, quarentena e notarização](ponte-avisos-do-sistema/2-mac-gatekeeper-quarentena-e-notarizacao.md)
- [3. Mac: App Nap e o sono](ponte-avisos-do-sistema/3-mac-app-nap-e-o-sono.md)
- [4. Windows: a pasta Inicializar, a chave `Run` e a tarefa agendada](ponte-avisos-do-sistema/4-windows-pasta-inicializar-chave-run-e-tarefa.md)
- [5. Windows: SmartScreen, Controle Inteligente de Aplicativos e Defender](ponte-avisos-do-sistema/5-windows-smartscreen-sac-e-defender.md)
- [6. Assinaturas e preços](ponte-avisos-do-sistema/6-assinaturas-e-precos.md)
- [7. Não provado, e o roteiro do Windows (para o chief)](ponte-avisos-do-sistema/7-nao-provado-e-roteiro-do-windows.md)
- [Apêndice: os experimentos](ponte-avisos-do-sistema/apendice-os-experimentos.md)
- [Fontes](ponte-avisos-do-sistema/fontes.md)
