# 3. Quando o Anki está pronto para gravar

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). O código do Anki é o do 26.11; o do repo é o de `main` no commit `210573a0`.

## A ordem das coisas ao abrir

O `loadProfile` do Anki (`qt/aqt/main.py:502-566`) faz, na linha principal e nesta ordem:

1. carrega a coleção (`loadCollection`);
2. mostra e puxa a janela (`show`, `activateWindow`, `raise_`);
3. avisa os complementos (`gui_hooks.profile_did_open`);
4. começa a sincronização ao abrir, se ela estiver ligada (`maybe_auto_sync_on_open_close`). O gancho `sync_will_start` dispara aqui, antes de a linha principal voltar ao laço de eventos (`main.py:1107-1118`);
5. quando a sincronização termina, dispara `sync_did_finish` e só então roda o `_onsuccess`, que procura atualização de complementos e do Anki (`main.py:525-537`). Essas perguntas estão na [parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md).

A Conexão com o Anki já responde antes disso tudo. O servidor dela sobe quando o complemento carrega, e o `/health` traz `"perfil": null` até haver coleção aberta. Isso foi provado nos Experimentos 4 e 5, onde o `/health` respondeu na tela de perfis com `{"ok": true, "versao": "0.4.58", "perfil": null}`.

O `perfil` do `/health` sai de `mw.col` e `mw.pm.name`, lidos fora da linha principal (`complemento/no_anki.py:17-20`, `complemento/servidor.py:31-38`). Então ele fica não nulo assim que a coleção carrega, um pouco antes de a sincronização começar. Isso não abre brecha. A gravação roda na linha principal (`_na_thread_principal`, `complemento/no_anki.py:47-62`), e por isso só roda depois que o `loadProfile` termina. Quando ela roda, a marca "sincronizando" já está posta: o `sync_will_start` liga essa marca (`no_anki.py:41-45, 307-308`), e a gravação a confere antes de escrever (`_se_pode_gravar`, `no_anki.py:143-151`). Durante a sincronização, gravar falha com `anki_syncing`.

## O sinal de "pode gravar"

1. **`GET /health` com `perfil` igual ao Perfil do Anki marcado.** Antes disso não há coleção. Se o `perfil` é outro, é o caso do [ADR 0016: o Perfil do Anki é guardado pela Conexão](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md): o Envio espera. Se é `null` por muito tempo, o Anki parou na tela de perfis ([parte 2](2-o-perfil-certo-e-a-instancia-unica.md)).
2. **Depois disso, entregar e deixar o Envio esperar.** O que falta saber já é tratado pelo Envio de hoje. Se a sincronização ao abrir ainda corre, ele recebe `anki_syncing`. Se a linha principal está presa por mais de 10 s, recebe `anki_busy` (`LIMITE_DA_LEITURA_S`, `no_anki.py:12, 47-62`). Nos dois casos ele fica na Etapa "Esperando o Anki" (`wait_anki`) e tenta de novo a cada 2 s (`Esperas.do_anki`, `complemento/esperas.py:10`; `complemento/envio.py:145-170`). A Ponte não precisa de outro sinal.
3. **O `POST /anki/responde`** responde `{"ok": true}` só se a linha principal está viva (`complemento/rotas_do_perfil.py:45-50`; [ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md)). Ele serve para a Ponte separar "o Anki está ocupado" de "o Anki travou". Não é sinal de pronto.

## Quanto tempo leva (na VPS)

Os números abaixo são de um Anki 26.11 sem tela, numa VPS Linux. Servem para ver a ordem de grandeza e onde o tempo vai, não para prometer prazos no Mac ou no Windows; os roteiros da [parte 8](8-nao-provado-e-roteiros-do-mac-e-do-windows.md) medem lá.

| Experimento | Situação | `/health` responde | `perfil` não nulo |
|---|---|---|---|
| 1 | primeira abertura de uma pasta nova (provavelmente com o cache do sistema e do QtWebEngine frio; não provado) | 33,28 s | 37,62 s |
| 2 | segunda abertura, com `-p` | 10,6 s | 10,86 s |
| 8 | outra pasta, já usada | — | 4,24 s |
| 6, rodada 1 / 2 | com sincronização ligada, contra o servidor de sincronização de teste | — | 2,32 s / 2,07 s |
| 7, rodada 1 / 2 | idem | — | 3,64 s / 2,9 s |
| 1 / 2, segunda rodada ([apêndice](apendice-os-experimentos.md)) | as mesmas aberturas dos Experimentos 1 e 2 | 16,84 s / 2,69 s | 17,32 s / 2,81 s |
| 6, rodada 3 / 4 | idem ao Experimento 6 | — | 1,96 s / 2,17 s |
| 7, rodada 3 / 4 | idem | — | 3,07 s / 2,3 s |

- **A sincronização ao abrir** contra o servidor de sincronização de teste levou 0,10 s, do `sync_will_start` ao `sync_did_finish`, na rodada 2 do Experimento 6. Na rodada 1, levou 0,50 s. A mídia continuou sincronizando por mais 0,27 s, mas isso não trava a gravação: a marca "sincronizando" da Conexão cai no `sync_did_finish`. Na mesma rodada, o `/health` já trazia o perfil em 2,07 s, e o `profile_did_open` veio em 2,16 s, o que confirma que o `perfil` aparece um pouco antes de a sincronização começar.
- **Contra o AnkiWeb** não foi medido: não há conta de teste, e a conta do dono não pode ser usada. O que se sabe do código é que cada transferência parada desiste no limite de rede do perfil: 60 s por padrão (`networkTimeout`, `qt/aqt/profiles.py:681-688, 736-737`; o monitor de E/S em `rslib/src/sync/http_client/io_monitor.rs:36-39`).
- **O `bridge/` antigo**, aposentado pelo PR [Aposentar a Conexão de hoje: sai o bridge e tudo o que só rodava no Windows (#179)](https://github.com/vinicius928e8r84/PerpetualMiner/pull/302), esperava o Anki até 90 s (`anki_wait_timeout_sec`, `bridge/anki_session.py:58` no commit `2f3cadc0^`). O limite da Ponte deve sair das medições no Mac e no Windows, não desse número.

## Quando o Anki não chega ao perfil

| O que acontece | Como a Ponte nota | O que fazer |
|---|---|---|
| Tela de perfis (`-p` inválido, perfil sumiu) | `/health` com `perfil: null` | a Conexão com o Anki entra no perfil marcado se ele existe ([parte 2](2-o-perfil-certo-e-a-instancia-unica.md)); senão, fechar por dentro ([parte 5](5-fechar-do-jeito-normal.md)) e dizer "o perfil sumiu" |
| Pergunta da sincronização (conflito, download completo) | gravar dá `anki_syncing` por muito tempo | trazer o Anki para a frente e dizer que ele espera uma resposta ([parte 4](4-a-sincronizacao-ao-abrir-e-ao-fechar.md)) |
| Linha principal presa | `/health` responde, `/anki/responde` não | o conserto do [ADR 0019: o conserto fecha à força só os donos da porta](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md) |
| O Anki nem abriu (caminho errado, Anki desinstalado) | `/health` nunca responde | o "conferir" do abridor ([parte 7](7-o-que-o-codigo-do-repo-ja-faz.md)) |
