# 6. Saber que foi a Ponte quem abriu, e a pessoa que chega no meio

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

A decisão do dono é esta: a Ponte só fecha o Anki que ela mesma abriu. Esta parte diz como a Ponte sabe disso, e quando um Anki que ela abriu passa a ser da pessoa. A regra geral é **errar para o lado de deixar aberto**. Um Anki que fica aberto sem precisar custa pouco: a pessoa fecha. Um Anki que fecha na mão da pessoa custa o que ela estava fazendo.

## 1. Antes de abrir: já tem Anki?

A Ponte só abre o Anki se **nenhum** Anki está rodando, em nenhum perfil e em nenhum estado. O sinal é o processo do programa do Anki que a Conexão anotou, o mesmo critério do conserto do [ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md):

- no Mac, `ps` filtrado pelo executável anotado (`anki_pids`, `complemento/conserto_do_anki.py:53-61`);
- no Windows, `ProcessosDoAnki` (`complemento/conserto_do_anki_windows.py:62-69`).

A trava da coleção, da pesquisa [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122), **não basta aqui**. Um Anki parado na tela de perfis não trava coleção nenhuma.

Se já tem Anki rodando, ele é da pessoa. A Ponte usa o que está aberto, como a Conexão com o Anki faz hoje, e **nunca o fecha**. Abrir de novo não serviria para nada: o segundo Anki só manda `"raise"` e sai, sem o `-p`, e ainda puxa a janela para a frente ([parte 2](2-o-perfil-certo-e-a-instancia-unica.md)).

## 2. Ao abrir: guardar quem nasceu

A Ponte guarda, em disco, `{pid, hora em que o processo nasceu, hora em que a Ponte mandou abrir}`. Em disco, porque a Ponte pode reiniciar no meio. A hora de nascimento evita confundir com outro processo que reusou o mesmo pid, o mesmo cuidado que o conserto já tem (`LaunchersDoAnki`, `conserto_do_anki_windows.py:73-89`).

- **No Windows,** o `CreateProcess` da [parte 1](1-abrir-sem-roubar-a-tela.md) devolve o pid. Da tag 26.08.1 em diante, o `anki.exe` do instalador é o próprio Anki, num processo só ([parte 7](7-o-que-o-codigo-do-repo-ja-faz.md)). **Se esse processo sai sozinho em poucos segundos com código 0, ele era um segundo Anki.** No Experimento 3 o segundo saiu em 2,47 s, e no Experimento 8 em 2,83 s. Isso quer dizer que outro Anki ganhou a corrida, e esse outro é da pessoa.
- **No Mac,** o `open` não devolve o pid. A Ponte procura o processo do executável anotado logo depois. Se ele nasceu depois de a Ponte mandar abrir, é dela. Se a pessoa abriu o Anki no mesmo segundo, a Ponte não tem como separar as duas aberturas pelo processo. O sinal do passo 3 cobre esse caso: a abertura da pessoa ativa o Anki, e a da Ponte não.

## 3. Durante: a pessoa chegou?

Um Anki aberto pela Ponte **passa a ser da pessoa** no primeiro destes sinais. Todos são vistos de dentro do Anki pela Conexão com o Anki, e a Ponte pergunta por eles antes de fechar:

| Sinal | Como a pessoa causa | De onde vem |
|---|---|---|
| O Anki recebe `"raise"` pela instância única | duplo clique no atalho com o Anki aberto. No Windows isso abre um segundo processo, que manda `"raise"` e sai | `mw.app.appMsg` (`qt/aqt/__init__.py:333, 419, 429`; ligado em `main.py:1782`); **provado na VPS**: no Experimento 8, uma sonda recebeu `appMsg` = `"raise"` |
| O Anki fica ativo (`QGuiApplication.applicationStateChanged` → `ApplicationActive`) | clicar na janela, no botão da barra de tarefas ou no ícone do Dock. No Mac, o duplo clique no Anki que já roda vira um evento *reopen*, que o Qt transforma em `ApplicationActive` | `qcocoaapplicationdelegate.mm:296-312` do qtbase 6.11.2; Apple, `applicationShouldHandleReopen`: *"sent whenever the Finder reactivates an already running application because someone double-clicked it again or used the dock to activate it"*. **Não provado** no Mac e no Windows |
| Abriu outra janela do Anki (Adicionar, Navegador, Estatísticas…) | usar o Anki | `aqt.dialogs.allClosed()` falso ([parte 5](5-fechar-do-jeito-normal.md)) |
| O Anki saiu da tela de baralhos (`mw.state` diferente de `deckBrowser`) | estudar | `moveToState`, `qt/aqt/main.py:770-775` |

**Por que "ficou ativo" serve de sinal:** a Ponte abre o Anki sem ativá-lo ([parte 1](1-abrir-sem-roubar-a-tela.md)). Então, se ele ficou ativo, quem ativou foi a pessoa.

- Se o jeito de abrir sem ativar falhar em algum sistema, o Anki vai se marcar como "da pessoa" sozinho e ficar aberto. É o erro para o lado seguro. Só que então a Ponte nunca fecharia nada nesse sistema, e por isso os roteiros da [parte 8](8-nao-provado-e-roteiros-do-mac-e-do-windows.md) medem isso primeiro.
- Os sinais "abriu outra janela" e "saiu da tela de baralhos" já existem hoje no Anki. Os dois primeiros pedem um gancho novo no complemento, que guarda a marca "a pessoa usou" até o Anki fechar.

**O que a pessoa vê quando chega no meio:**

- **No Windows:**
  - Com o Anki sem nada para fazer, o `"raise"` traz a janela para a frente (`onAppMsg`, `qt/aqt/main.py:1784-1823`).
  - Com uma caixa de progresso aberta (`progress.busy()`), por exemplo durante a sincronização, o `"raise"` é **descartado** em silêncio (l.1806-1813). A pessoa clica e nada acontece, e tem de clicar de novo.
  - Enquanto o Anki ainda está abrindo (`state == "startup"`), o `"raise"` é repetido a cada 1 s até dar (l.1787-1794).
  - Tudo isso está **não provado** no Windows.
- **No Mac:** o Anki vem para a frente pelo próprio sistema, já que o clique é no app que já roda. Se a Ponte o abriu escondido (`-j`), ainda falta provar que ele aparece com o clique no Dock. Está **não provado**.
- **Nos dois:** a partir daí o Anki é da pessoa. A Ponte grava o que falta, se falta, pelo mesmo Anki, e **não o fecha**. Se o perfil aberto não é o marcado, o Envio espera ([ADR 0016: o Perfil do Anki é guardado pela Conexão](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md)).

## 4. Ao fechar

A Ponte só pede o fecho se tudo isto vale:

- o processo guardado ainda é o mesmo (pid e hora de nascimento);
- a Conexão diz que ninguém usou o Anki;
- as outras conferências da [parte 5](5-fechar-do-jeito-normal.md) passam.

Se a Ponte reiniciou no meio e achou o registro em disco, vale o mesmo. Se ela não acha o registro, o Anki é tratado como da pessoa.

**Se a pessoa chega durante o fecho,** o fecho já começou e não volta: o Anki fecha. No Windows, o duplo clique dela ou chega ao Anki que está fechando, ou, se a instância única já se desfez, abre um Anki novo, que é dela. No Mac, um clique no Dock durante o fecho cai no Anki que está saindo. Nos dois casos, o pior que acontece é a pessoa abrir o Anki de novo. Isso está **não provado** e não foi medido.
