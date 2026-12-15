# 5. Fechar do jeito normal, sem perder a sincronização

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). O código é o do Anki 26.11; o 24.11 tem a mesma lógica nos pontos citados.

"Fechar do jeito normal" é passar pelo `closeEvent` da janela principal, o mesmo caminho do botão de fechar. Com um perfil aberto, ele ignora o evento e chama `unloadProfileAndExit` (`qt/aqt/main.py:1250-1259`). Esse caminho sincroniza, faz a cópia de segurança e fecha a coleção ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)). Na tela de perfis, ele fecha a tela de perfis, e o Anki sai sem sincronizar, porque não há coleção.

## Os jeitos de pedir o fecho

| Jeito | Com perfil aberto | Na tela de perfis | Prova |
|---|---|---|---|
| **`mw.close()` na linha principal do Anki** (por dentro, pela Conexão com o Anki) | fecha pelo caminho normal | fecha | **provado na VPS**: Experimento 9a, 3,0 s, código 0, `profile_will_close` em 0,05 s; Experimento 9b, 1,28 s, código 0. Na segunda rodada, 0,83 s e 0,7 s, com código 0 ([apêndice](apendice-os-experimentos.md)) |
| **SIGTERM** (Mac e Linux) | fecha pelo caminho normal: o Anki trata o sinal com `self.close()` 100 ms depois (`main.py:993-1001`) | **não fecha**: o `single_shot` exige coleção aberta e descarta o pedido (`progress.py:110-129`) | **provado na VPS**: Experimentos 1, 2, 6 e 7 fecharam com código 0. Nos Experimentos 4 e 5, o Anki continuou aberto depois de 60 s e de 30 s, com *"Ignored progress func as collection unloaded: <function AnkiQt.onUnixSignal.<locals>.quit …>"* no log |
| **`WM_CLOSE`** (Windows: `Process.CloseMainWindow()`) | deve fechar pelo caminho normal: o Qt transforma `WM_CLOSE` num pedido de fechar a janela (`qtwindowsglobal.h:181-182`, `qwindowscontext.cpp:1087-1088` do qtbase 6.11.2), que chega ao `closeEvent` | deve fechar | **não provado**. O .NET devolve `false`, sem mandar nada, se a janela principal está desligada (`WS_DISABLED`) ou se não tem janela principal (`Process.Windows.cs:586-605` do dotnet/runtime; `Process.cs:1239-1246` do .NET Framework). A janela fica desligada durante o fecho (`setEnabled(False)`, `main.py:701-703`), então um segundo pedido nesse meio tempo não faz nada |
| **"Sair" pelo menu do Mac, "Encerrar" no Dock, ou `quit` por Apple Event** | o item "Sair" do Anki (atalho Ctrl+Q) chama `self.close` (`main.py:1439`, `forms/main.ui:116-121`), o mesmo caminho do `mw.close()`. O "Encerrar" do Dock e o Apple Event chegam ao Qt como `applicationShouldTerminate` (`qcocoaapplicationdelegate.mm:82-115` do qtbase 6.11.2) | — | **não provado**. O caminho do `applicationShouldTerminate` até o `closeEvent` do Anki não foi lido até o fim |
| **SIGKILL, `Stop-Process -Force`, `TerminateProcess`** | **não sincroniza** e não faz cópia; pode deixar o `-wal` cheio, o caso da regra 4 da pesquisa [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122) | — | é o conserto do [ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md), só para o Anki travado |

- **O pedido de fechar não pode ir duas vezes.** É a mesma armadilha do [ADR 0016: o Perfil do Anki é guardado pela Conexão](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md): o segundo clique durante a sincronização do fecho não pode fechar de novo.
- **Pelo código, um segundo `closeEvent` durante o fecho** chamaria `unloadProfileAndExit` outra vez, e isso não foi testado. A Ponte pede uma vez só e depois só espera o processo sair.
- **O SIGTERM durante a sincronização espera.** Com uma caixa de progresso aberta, o `quit` é adiado de 100 em 100 ms (`progress.py:120-127`).

**O jeito recomendado é o de dentro.** Uma rota da Conexão com o Anki roda `mw.close()` na linha principal. É o único jeito que funciona nos dois estados e nos dois sistemas, e foi provado na VPS. Ele também deixa a Conexão conferir, antes, se dá para fechar sem atrapalhar ninguém (a lista abaixo). A rota não existe hoje. As rotas de hoje são `/health`, `/anki/profiles`, `/anki/profile`, `/anki/profile/open` e `/anki/responde` (`complemento/servidor.py`). Quem é dono dela e da porta é o grilling [Grilling: quem é dono da porta 8766 e de cada dado, a Ponte ou o complemento](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1125).

**Se a Conexão não responde,** o que sobra é:

- no Mac, o SIGTERM, que só funciona com perfil aberto;
- no Windows, o `WM_CLOSE`.

Se nem assim o Anki sai, a Ponte **não força**. Ela deixa o Anki aberto, porque um Anki aberto à toa custa menos que uma sincronização perdida.

## O que pode prender o fecho na pessoa

O fecho é assíncrono. Ele para e espera nestes casos:

| O que | Texto em pt-BR | Fonte |
|---|---|---|
| Janela de Adicionar com algo escrito | "Descartar entrada atual?", com o botão de descartar do Qt e "Continuar Editando" | `addcards.py:107-134`; `aqt/__init__.py:180-205` |
| Outras janelas que não são `silentlyClose` | cada uma decide (`closeWithCallback`) | `aqt/__init__.py:198-202` |
| Sincronização completa pedida pelo AnkiWeb | a pergunta de conflito da [parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md) | `sync.py:138-202` |
| Mídia ainda subindo | a janela "Log da Sincronização de Mídia", até acabar | `mediasync.py:115-130` |
| Rede que não responde | nada; espera até o limite de rede do perfil, 60 s por padrão | [parte 3](3-quando-o-anki-esta-pronto-para-gravar.md) |

**O que a Conexão confere antes de fechar,** na linha principal, no mesmo passo do `mw.close()`:

1. **Nenhuma janela modal aberta** (`app.activeModalWidget()` vazio). É o mesmo teste que a Conexão já faz antes de entrar no perfil (`_janela_de_perfis_livre`, `complemento/no_anki.py:94-98`). Uma pergunta de atualização (`msgbox.exec()`, `update.py:65-87`) ou de sincronização aberta é sinal de que alguém precisa responder.
2. **Nenhuma outra janela do Anki aberta** (`aqt.dialogs.allClosed()`, `aqt/__init__.py:177-178`). Se o Navegador ou o Adicionar estão abertos, foi a pessoa quem abriu.
3. **Não está sincronizando.** É a marca que a Conexão já tem (`no_anki.py:41-45`).
4. **A pessoa não usou o Anki desde que a Ponte o abriu** ([parte 6](6-saber-que-foi-a-ponte-quem-abriu.md)).
5. **Nenhum Envio está na fila ou gravando.**

Se alguma falha, a Ponte não fecha e deixa o Anki como está. Isso é o desenho que sai da pesquisa, **não provado** como um todo. Só o `mw.close()` foi provado.

## Quando fechar

- **Depois do último Envio que espera o Anki.** Se outro Envio chega enquanto o Anki está aberto, a Ponte usa o mesmo Anki.
- **Esperar um pouco depois de gravar**, para juntar Envios próximos numa abertura só. Quanto esperar é decisão de produto, e não foi medido. Cada abertura custa uma sincronização ao abrir e outra ao fechar ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)), e a cópia de segurança no máximo a cada 30 min.
- **O fecho não muda o resultado do Envio.** O Envio termina "Concluído" quando grava, antes do fecho. O que o fecho decide é só se a Remessa já subiu para o AnkiWeb, e sem rede ela fica no computador ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)).
