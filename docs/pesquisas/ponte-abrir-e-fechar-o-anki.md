# Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois

Pesquisa do ticket [Pesquisa: abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1123), do [Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118). Só pesquisa: nada foi implementado.

A pesquisa segue a decisão do dono: **a Ponte abre o Anki só para gravar Cartões, e o fecha depois só se foi ela quem o abriu.** "Ponte" é um nome provisório. O nome final sai de [Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131).

Tudo foi lido em **2026-12-15**. As versões lidas foram estas:

- o Anki **26.11**: tag `26.11`, commit `3bd44804`, de 2026-12-09, a última tag no dia da leitura;
- o Anki **24.11**: tag `24.11`, commit `87ccd24e`. Era a versão instalada no Mac do dono no dia (macOS 15.6.1);
- o Qt **6.11.2**, o que o instalador do 26.11 fixa, e o Qt **6.6.2**, o do Anki 24.11 do Mac;
- o modelo do Briefcase que o instalador do 26.11 usa no Windows: `ankitects/briefcase-windows-VisualStudio-template`, commit `0c95589a`;
- este repo: `main`, commit `210573a0`.

Os Experimentos rodaram na VPS (Linux), com o Anki 26.11 do PyPI, sem tela (`QT_QPA_PLATFORM=offscreen`), em pastas descartáveis e com um servidor de sincronização de teste. Nenhum dado do dono foi usado.

- **O Mac do dono** foi tentado quatro vezes, e as quatro pararam na proteção de uso, porque a pessoa estava usando o Mac.
- **O PC com Windows** não foi usado.

O que só eles provam, sobretudo o "sem roubar a tela", está marcado **não provado**, e há um roteiro para cada um na [parte 8](ponte-abrir-e-fechar-o-anki/8-nao-provado-e-roteiros-do-mac-e-do-windows.md). Os Experimentos estão no [apêndice](ponte-abrir-e-fechar-o-anki/apendice-os-experimentos.md).

## Resposta curta: o roteiro

1. **Só abrir se nenhum Anki está rodando**, em nenhum perfil e em nenhum estado. O sinal é o processo do programa do Anki, procurado pelo caminho do programa que a Ponte abre. A trava da coleção não basta, porque um Anki na tela de perfis não trava nada. Se já tem Anki rodando, ele é da pessoa: a Ponte grava por ele, e **nunca o fecha**. Abrir outro não adianta: o segundo Anki só manda `"raise"` ao primeiro e sai em 2 a 3 s, e o `-p` dele se perde (Experimentos 3 e 8, na VPS). Ver as partes [2](ponte-abrir-e-fechar-o-anki/2-o-perfil-certo-e-a-instancia-unica.md) e [6](ponte-abrir-e-fechar-o-anki/6-saber-que-foi-a-ponte-quem-abriu.md).
2. **Só abrir com `-p` de um Perfil do Anki que existe.** A Ponte lê os perfis no `prefs21.db`, só leitura e com `immutable=1`. Se o perfil marcado não está lá, não abre, e o Envio diz que o perfil sumiu. Um `-p` de perfil que não existe deixa o Anki na tela de perfis, que rouba a tela e onde não se grava nada (Experimento 4). Ver a [parte 2](ponte-abrir-e-fechar-o-anki/2-o-perfil-certo-e-a-instancia-unica.md).
3. **Abrir sem roubar a tela.** Isto é **não provado** nos dois sistemas. Ver a [parte 1](ponte-abrir-e-fechar-o-anki/1-abrir-sem-roubar-a-tela.md).
   - **No Mac:** `open -g -j -a <Anki.app> --env QT_MAC_DISABLE_FOREGROUND_APPLICATION_TRANSFORM=1 --env QT_MAC_SET_RAISE_PROCESS=0 --args -p <perfil>`. O `-g -j` sozinho não deve bastar, porque o Qt ativa o app ao terminar de abrir, e o Anki chama `raise_()` ao abrir o perfil. As duas variáveis desligam essas duas ativações.
   - **No Windows:** `CreateProcess` com `STARTF_USESHOWWINDOW` e `wShowWindow = 7` (`SW_SHOWMINNOACTIVE`). O `Start-Process` de hoje ativa a janela, e com `-WindowStyle Minimized` também. Mesmo com o 7, o `activateWindow()` do Anki pode fazer o botão piscar na barra de tarefas.
4. **Guardar quem abriu:** `{pid, hora em que o processo nasceu, hora em que a Ponte mandou abrir}`, em disco. No Windows, se o processo aberto sai sozinho em poucos segundos com código 0, outro Anki ganhou a corrida, e esse outro é da pessoa. Ver a [parte 6](ponte-abrir-e-fechar-o-anki/6-saber-que-foi-a-ponte-quem-abriu.md).
5. **"Pode gravar" é o `/health` da Conexão com o Anki com `perfil` igual ao marcado.** Depois disso, a Ponte entrega, e o Envio espera como já espera hoje. Ele recebe `anki_syncing` durante a sincronização ao abrir e `anki_busy` com a linha principal presa. Nos dois casos fica na Etapa "Esperando o Anki" e tenta de novo a cada 2 s. Ver a [parte 3](ponte-abrir-e-fechar-o-anki/3-quando-o-anki-esta-pronto-para-gravar.md).
   - Na VPS, o perfil apareceu entre 1,96 s e 37,62 s depois de abrir. A primeira abertura de uma pasta nova foi a mais lenta.
   - Um `perfil: null` que não passa quer dizer tela de perfis.
6. **A sincronização ao abrir e ao fechar é a do Anki, como a pessoa a deixou.** A Ponte não mexe nela. Ver a [parte 4](ponte-abrir-e-fechar-o-anki/4-a-sincronizacao-ao-abrir-e-ao-fechar.md).
   - **Com rede, o fecho normal sobe a Remessa.** Isso foi provado contra o servidor de sincronização que vem no próprio Anki: 0 notas no servidor antes, 1 depois (Experimento 6). Contra o AnkiWeb, nada foi medido.
   - **Sem rede, o Anki fecha do mesmo jeito.** A Remessa fica no computador com `usn` -1 (Experimento 7). Pelo código, ela sobe na próxima sincronização com rede; isso é **não provado**. O aviso de erro some com o Anki, e **ninguém fica sabendo**.
   - **Uma pergunta de conflito ou uma mensagem do servidor, durante a sincronização ao abrir, param a gravação até alguém responder.** O aviso de versão nova do Anki vem depois e não para a gravação, mas para o fecho. Com o Anki escondido, essas perguntas também ficam escondidas, e a Ponte tem de trazer o Anki para a frente.
7. **Fechar por dentro, uma vez, e só depois de conferir.** A Conexão com o Anki ganha uma rota que roda `mw.close()` na linha principal. Ela foi provada com o perfil aberto (3,0 s e 0,83 s) e na tela de perfis (1,28 s e 0,7 s), em duas rodadas do Experimento 9. Ver a [parte 5](ponte-abrir-e-fechar-o-anki/5-fechar-do-jeito-normal.md).
   - **Antes de fechar, no mesmo passo, a Conexão confere:**
     - nenhuma janela modal;
     - nenhuma outra janela do Anki;
     - nada sincronizando;
     - ninguém usou o Anki;
     - nenhum Envio na fila.
   - **Se a Conexão não responde:** SIGTERM no Mac, que não fecha na tela de perfis (Experimentos 4 e 5), e `WM_CLOSE` no Windows, que é **não provado** e não faz nada com a janela desligada.
   - **Nunca forçar.** Matar pula a sincronização do fecho.
8. **O Anki passa a ser da pessoa no primeiro sinal de uso.** Os sinais são:
   - um `"raise"` da instância única (Experimento 8);
   - o Anki ficar ativo;
   - outra janela do Anki aberta;
   - sair da tela de baralhos.

   A partir daí a Ponte não fecha esse Anki. Na dúvida, ela o deixa aberto. Ver a [parte 6](ponte-abrir-e-fechar-o-anki/6-saber-que-foi-a-ponte-quem-abriu.md).
9. **O abridor e o conserto de hoje são o ponto de partida, não a resposta.** Ver a [parte 7](ponte-abrir-e-fechar-o-anki/7-o-que-o-codigo-do-repo-ja-faz.md).
   - **O abridor** ([ADR 0052: o abridor sabe três coisas](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0052-the-opener-knows-three-things-and-is-registered-where-it-was-seen-to-work.md)) já sabe onde está o Anki e qual é o perfil. Mas, pelo código, ele rouba a tela nos dois sistemas, não confere se o perfil existe, e não diz quando o Anki está pronto.
   - **O conserto** ([ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md)) é para o Anki travado ou com o complemento desligado. Com o Anki travado, ele fecha à força, o que a Ponte não deve fazer para fechar. No Mac, ele não consegue fechar um Anki parado na tela de perfis, porque ali o SIGTERM é ignorado (Experimentos 4 e 5, na VPS). No Windows, com o instalador novo do Anki, ele procura o Anki por um programa que talvez não seja o Anki (**não provado**).

## O que a pessoa vê, em cada sistema

Pelo código, o esperado com o roteiro acima é isto. Quase tudo é **não provado** nos sistemas de verdade. Os roteiros da [parte 8](ponte-abrir-e-fechar-o-anki/8-nao-provado-e-roteiros-do-mac-e-do-windows.md) medem isso.

| Momento | Mac | Windows |
|---|---|---|
| A Ponte abre o Anki | o ícone do Anki aparece no Dock, sem janela. O app da frente não muda. Hoje, o Anki vem para a frente | um botão novo do Anki na barra de tarefas, minimizado, talvez piscando. Hoje, a janela do Anki vem para a frente |
| Sincronização ao abrir | nada da caixa "Verificando...", que espera o Anki ter foco. Se o balão "Sincronização da coleção concluída." aparece com o Anki escondido, não foi lido no Qt do Mac | nada da caixa "Verificando...". O balão amarelo "Sincronização da coleção concluída." pode aparecer por 3 s por cima do que a pessoa faz |
| O Anki para numa pergunta (conflito, aviso do servidor, versão nova do Anki) | nada, porque a pergunta está no Anki escondido. A gravação espera até a Ponte trazer o Anki para a frente | igual, com o Anki minimizado |
| A Ponte grava | nada no Anki. A extensão mostra o Envio, como hoje | igual |
| A Ponte fecha | o ícone sai do Dock | o botão sai da barra de tarefas |
| Fecho sem rede | nada. A Remessa fica no computador | igual |
| A pessoa chega no meio | um clique no Dock traz o Anki, e ele fica aberto | um clique no botão, ou um duplo clique no atalho, traz o Anki, e ele fica aberto. Com uma caixa de progresso aberta, o duplo clique é ignorado e precisa ser repetido |
| A pessoa chega durante o fecho | o Anki fecha, e ela o abre de novo | igual |

O que a extensão mostra em cada um desses momentos é do protótipo [Protótipo: o que a extensão mostra com a Ponte (Anki fechado, abrindo, gravando, fechando)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1130).

## As partes

- [1. Abrir o Anki sem roubar a tela](ponte-abrir-e-fechar-o-anki/1-abrir-sem-roubar-a-tela.md)
- [2. O perfil certo (`-p`) e a instância única](ponte-abrir-e-fechar-o-anki/2-o-perfil-certo-e-a-instancia-unica.md)
- [3. Quando o Anki está pronto para gravar](ponte-abrir-e-fechar-o-anki/3-quando-o-anki-esta-pronto-para-gravar.md)
- [4. A sincronização ao abrir e ao fechar: o que a pessoa vê, quanto leva, e se a Remessa sobe](ponte-abrir-e-fechar-o-anki/4-a-sincronizacao-ao-abrir-e-ao-fechar.md)
- [5. Fechar do jeito normal, sem perder a sincronização](ponte-abrir-e-fechar-o-anki/5-fechar-do-jeito-normal.md)
- [6. Saber que foi a Ponte quem abriu, e a pessoa que chega no meio](ponte-abrir-e-fechar-o-anki/6-saber-que-foi-a-ponte-quem-abriu.md)
- [7. O que o código do repo já faz](ponte-abrir-e-fechar-o-anki/7-o-que-o-codigo-do-repo-ja-faz.md)
- [8. O que ficou não provado, e os roteiros do Mac e do Windows](ponte-abrir-e-fechar-o-anki/8-nao-provado-e-roteiros-do-mac-e-do-windows.md)
- [Fontes (todas lidas em 2026-12-15)](ponte-abrir-e-fechar-o-anki/fontes.md)
- [Apêndice: os Experimentos](ponte-abrir-e-fechar-o-anki/apendice-os-experimentos.md)

Os scripts dos Experimentos e dos roteiros estão em [`experimentos/`](ponte-abrir-e-fechar-o-anki/experimentos/), e o que eles imprimiram, em [`experimentos/saidas/`](ponte-abrir-e-fechar-o-anki/experimentos/saidas/).
