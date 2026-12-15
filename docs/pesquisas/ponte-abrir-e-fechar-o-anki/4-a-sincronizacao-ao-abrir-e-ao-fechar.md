# 4. A sincronização ao abrir e ao fechar: o que a pessoa vê, quanto leva, e se a Remessa sobe

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md). O código é o do Anki 26.11. Os textos em português são os do `pt-BR` dos repositórios de tradução do Anki (`anki-core-i18n` `63a316b9`, `anki-desktop-ftl` `5f3558da`).

## Quando o Anki sincroniza sozinho

O Anki sincroniza ao abrir e ao fechar o perfil só se as três coisas forem verdade (`can_auto_sync`, `qt/aqt/main.py:1120-1136`):

- a pessoa entrou no AnkiWeb (`syncKey` no perfil);
- o Anki não está em modo seguro;
- a opção "Sincronizar automaticamente ao abrir/fechar perfil de usuário" está ligada (`autoSync`). Ela vem ligada (`qt/aqt/profiles.py:677-679`).

A mídia vai junto se `syncMedia` está ligado, e ele também vem ligado (`profiles.py:674-675`).

A Ponte não deve mexer nessas opções, que são da pessoa. A pesquisa só descreve o que acontece com elas como vêm.

## Ao abrir

A ordem está na [parte 3](3-quando-o-anki-esta-pronto-para-gravar.md). O que a pessoa pode ver, em ordem:

| O quê | Texto em pt-BR | Bloqueia? | Fonte |
|---|---|---|---|
| Caixa de progresso, depois de 100 ms, só se uma janela do Anki tem foco | "Verificando...". O título da caixa segue a etapa: "Sincronizando..." enquanto conecta e troca os dados, e "Verificando..." no fim | modal para o Anki inteiro (`ApplicationModal`), some sozinha | `sync.py:78-88, 129-135`, `progress.py:134-171, 317-324`, `rslib/src/progress.rs:161-165` |
| Balão amarelo no pé da janela, por 3 s | "Sincronização da coleção concluída." | não | `sync.py:121-125`, `utils.py:1061-1100` |
| Ícone de sincronização girando, enquanto a mídia sobe | — | não | `mediasync.py:110` |
| Mensagem do servidor do AnkiWeb, quando há | o texto do servidor | **sim**: espera o OK (`diag.exec()`) | `sync.py:119-120`, `utils.py:342-406` |
| Sincronização completa, quando o servidor a pede (`FULL_SYNC`, `FULL_DOWNLOAD`, `FULL_UPLOAD`, em `proto/anki/sync.proto:56-65`) | "Há um conflito entre os baralhos neste dispositivo e AnkiWeb. Você deve escolher qual versão manter:" com "Enviar para o AnkiWeb", "Baixar do AnkiWeb" e "Cancelar"; ou "A coleção local não possui cartões. Baixar do 'AnkiWeb'?" | **sim**: espera a resposta | `sync.py:138-202` |
| Erro de rede | "Por favor, verifique sua conexão à internet." ou "Ocorreu um erro de rede.", com "Detalhes do erro: …" | não: a caixa fica aberta, e o Anki segue | `sync.py:68-75`, `rslib/src/error/network.rs:146-160, 200-213` |
| Login vencido | aviso, e o Anki **apaga o login** | não | `sync.py:69-71` |

- **Provado na VPS** (Experimento 6, rodada 1, sem tela; ali a caixa apareceu, então o Qt sem tela tem uma janela com foco): "Checking..." ficou visível de 2,70 s a 3,23 s, e o balão (`CustomLabel`) apareceu em 2,94 s. Na rodada 2, a sincronização levou 0,10 s, e a caixa nem chegou a aparecer; o balão ficou de 2,58 s a 5,40 s.
- **Com o Anki em segundo plano**, a caixa "Verificando..." é adiada enquanto nenhuma janela do Anki tem foco ([parte 1](1-abrir-sem-roubar-a-tela.md)). O balão não depende de foco. Isso está **não provado** no Mac e no Windows.
- **Enquanto uma pergunta da sincronização está aberta, a gravação espera.** O `sync_did_finish` só vem quando a pessoa responde (`main.py:1107-1118`, `sync.py:111-125, 153-160`), e até lá a Conexão devolve `anki_syncing`. Com o Anki escondido, a pergunta fica escondida também. A Ponte nota isso por um "Esperando o Anki" que não acaba, e o que fazer é trazer o Anki para a frente e dizer que ele espera uma resposta. Quanto tempo esperar antes disso, não foi medido.

**Depois da sincronização vêm as perguntas de atualização.** O `_onsuccess` do `loadProfile` roda depois da sincronização (`main.py:525-537`).

- **Complementos.** No máximo uma vez por dia, ou depois de o Anki ser atualizado, ele procura atualização de complementos (`maybe_check_for_addon_updates`, `main.py:1022-1036`, se `check_for_addon_updates` está ligado, `profiles.py:602-603`). Só pergunta se algum complemento com atualização ligada tem versão nova, numa janela não modal (`addons.py:1574`). A Conexão com o Anki desliga a atualização do Anki para si mesma ([ADR 0018: a Conexão se atualiza pelo AnkiWeb](https://github.com/vinicius928e8r84/PerpetualMiner/blob/main/docs/adr/0018-ankiweb-com-atualizacao-automatica-ligada.md)). Então só **outros** complementos da pessoa abrem essa janela.
- **O próprio Anki.** Depois vem a procura de versão nova do Anki, se `check_for_updates` está ligado (`main.py:1520-1524`, `profiles.py:668-669`). Ela pode mostrar três coisas (`qt/aqt/update.py:20-56`):
  - "Para garantir que a sua coleção funcione corretamente … o Anki precisa que o relógio interno de seu computador esteja configurado corretamente", se o relógio está mais de 300 s errado. O OK dessa caixa **fecha todas as janelas**: `callback=mw.app.closeAllWindows`.
  - Uma mensagem do servidor, numa janela que espera o OK.
  - "'Anki' Atualizado. O 'Anki' X está disponível. Gostaria de fazer o carregamento agora?", com "Ignorar esta atualização", numa caixa que **espera a resposta** (`msgbox.exec()`, `update.py:65-87`).
- Nenhuma dessas perguntas para a gravação, porque a marca "sincronizando" já caiu. Elas atrapalham o fecho, que é o assunto da [parte 5](5-fechar-do-jeito-normal.md).

## Ao fechar

O fecho do perfil (`unloadProfile` → `unloadCollection`, `main.py:568-574, 693-746`) faz, nesta ordem:

1. **Fecha as outras janelas** (`closeAllWindows`, `main.py:705, 987-988`; `aqt/__init__.py:180-205`). Janelas `silentlyClose` fecham direto. As outras são perguntadas: a de Adicionar com texto pergunta "Descartar entrada atual?" com "Continuar Editando" (`addcards.py:107-134`), e **o fecho espera a pessoa**.
2. **Desliga a janela principal** (`setEnabled(False)`, `main.py:701-703`).
3. **Sincroniza a coleção**, com o mesmo "Verificando..." e o mesmo balão da abertura.
4. **Se a mídia ainda está subindo**, mostra a janela "Log da Sincronização de Mídia" e espera ela terminar (`mediasync.py:115-130`).
5. **Fecha a coleção.** Mostra "Fazendo Cópia de Segurança..." (`main.py:707-743`). Faz a cópia de segurança só se a coleção mudou desde a última e se a última tem mais de 30 min (`rslib/src/collection/backup.rs:28-75`; o padrão de 30 min está em `rslib/src/config/mod.rs:286-296`). Otimiza o banco a cada 14 dias (`main.py:756-765`).
6. **Esconde a janela e sai** (`_unloadProfile`, `cleanupAndExit`, `main.py:576-623`).

Medido na VPS, do sinal de fechar até o processo sair:

| Experimento | Situação | Tempo |
|---|---|---|
| 1 | primeira vez, **com** cópia de segurança, sem sincronização | 5,33 s |
| 2 | sem cópia (a última tinha menos de 30 min), sem sincronização | 1,69 s |
| 6, rodada 1 / 2 | sincronização com o servidor de sincronização de teste, com a nota nova | 2,15 s / 3,05 s |
| 7, rodada 1 / 2 | servidor desligado (conexão recusada) | 0,83 s / 1,40 s |
| 9a | fecho por dentro (`mw.close()`), sem sincronização | 3,0 s |
| 1 / 2 / 9a, segunda rodada ([apêndice](apendice-os-experimentos.md)) | os mesmos casos | 2,25 s / 1,99 s / 0,83 s |
| 6, rodada 3 / 4 | idem ao Experimento 6 | 4,83 s / 1,23 s |
| 7, rodada 3 / 4 | idem ao Experimento 7 | 1,09 s / 1,38 s |

Na rodada 2 do Experimento 6, "Checking..." apareceu de 11,60 s a 12,13 s, depois do `profile_will_close` em 11,46 s. Na rodada 1, não chegou a aparecer: se a caixa aparece depende de a sincronização passar de 100 ms. Na rodada 3, a sincronização ao fechar levou 2,25 s. A caixa apareceu com o título "Syncing..." (em pt-BR, "Sincronizando...") e depois "Checking...", e ficou visível por cerca de 2 s. Na rodada 4, a sincronização levou 0,06 s, e a caixa não apareceu. Contra o AnkiWeb, o tempo **não foi medido**.

## O fecho normal sobe a Remessa para o AnkiWeb?

**Sim, se a sincronização automática está ligada, a pessoa está no AnkiWeb, e a rede responde.**

- **Provado na VPS** contra o servidor de sincronização que vem no próprio Anki (`python -m anki.syncserver`), no Experimento 6. A nota gravada depois da sincronização ao abrir chegou ao servidor no fecho: o servidor foi de 0 notas para 1, nas quatro rodadas. Nas rodadas 2, 3 e 4, a nota local ficou com o `usn` do servidor (2).
- **O caso sem rede**, no Experimento 7, com o servidor desligado antes do fecho:
  - o Anki fechou normalmente em 0,83 s, 1,40 s, 1,09 s e 1,38 s, nas quatro rodadas;
  - o servidor ficou com 0 notas;
  - nas rodadas 2, 3 e 4, a nota local ficou com `usn` = -1.
- **O `usn` -1 quer dizer "ainda não foi para o servidor".** É o `usn()` do cliente (`rslib/src/storage/sync.rs:12-20`). A próxima sincronização manda o que tem `usn = -1` (`pending_object_clause`, `rslib/src/storage/sync.rs:66-74`; `rslib/src/sync/collection/chunks.rs`). A Remessa **não se perde**: ela fica na coleção deste computador e sobe na próxima vez que o Anki dele sincronizar com rede. Isso é leitura do código; a segunda sincronização não foi rodada.
- **O que a pessoa vê sem rede.** O aviso de erro de rede é criado: no Experimento 7, rodada 2, uma `MessageBox` ficou visível em 12,29 s. Mas o fecho não espera por ele. O `show_warning` não bloqueia (`MessageBox.open()`, `utils.py:127-180, 244-253`), e o fecho segue. O Anki ainda imprimiu *"Window should have been closed: <aqt.utils.MessageBox …>"* (`_checkForUnclosedWidgets`, `main.py:589-596`) e saiu. A caixa durou menos de 1 s, e com o Anki escondido nem isso. **Ninguém fica sabendo que a Remessa ficou só no computador.** Isso é para o protótipo [Protótipo: o que a extensão mostra com a Ponte (Anki fechado, abrindo, gravando, fechando)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1130).
- **Rede que não responde** (em vez de recusar) pode prender o fecho até o limite de rede do perfil, 60 s por padrão, por transferência parada ([parte 3](3-quando-o-anki-esta-pronto-para-gravar.md)). Isso **não foi medido**.
- **Sincronização completa no fecho.** Se o AnkiWeb pede sincronização completa, o fecho para na pergunta de conflito até a pessoa responder.
  - O que obriga à sincronização completa é o carimbo de esquema diferente do do servidor (`rslib/src/sync/collection/meta.rs:60-74`).
  - Num tipo de nota, o carimbo muda quando os campos mudam de ordem ou de número, quando muda o campo de ordenação, ou quando modelos de cartão entram, saem ou mudam de ordem (`rslib/src/notetype/schemachange.rs:65-102, 123-136`).
  - Mudar só o nome, o texto do modelo e o estilo não muda o carimbo. É o que `trocar_o_modelo` faz (`complemento/cartoes_do_anki.py:56-68`, por `update_dict`).
  - Criar um tipo de nota novo também não muda o carimbo (`add_notetype_inner`, `rslib/src/notetype/mod.rs:742-752`). É o que `_criar_tipo_de_nota` faz (`complemento/no_anki.py:227-240`).
  - Então o que a Conexão grava não leva a uma sincronização completa. Isso é leitura do código, **não provado**.

**Com a sincronização automática desligada, ou sem login no AnkiWeb,** o fecho não sobe nada, e a Remessa fica só no computador até a pessoa sincronizar. É o mesmo que acontece hoje com o Anki aberto pela pessoa.
