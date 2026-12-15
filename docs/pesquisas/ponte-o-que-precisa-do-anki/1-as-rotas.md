# 1. As rotas

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md). Os arquivos citados sem pasta estão em `complemento/`; os scripts citados estão [nesta pasta](./) e no [apêndice](experimentos.md).

São as 42 rotas de `ROTAS` (`complemento/servidor.py:41-64`), mais a página `GET /auth/callback` (`paginas_do_navegador.py`). A lista foi tirada do próprio dicionário: o `servidor` foi importado com `sys.modules["aqt"] = None`, e cada função foi localizada com `inspect`. Os arquivos citados sem pasta estão em `complemento/`.

A coluna "Na Ponte" usa três respostas:

- **sozinha**: a Ponte faz a rota sem o Anki;
- **sozinha com o Anki fechado**: lendo o arquivo; com o Anki aberto, a leitura vai pelo complemento;
- **espera a hora de gravar**: a rota só se completa com o Anki aberto para gravar.

### Só `user_files` (12)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /custos/teto` | `rotas_do_teto.py:2` → `TetoDoMes`, com `teto-do-mes.json` (`montagem_da_conexao.py:105`) | Sozinha. Só muda a pasta de dados. Quem é dono dela é assunto de "[Grilling: quem é dono da porta 8766 e de cada dado, a Ponte ou o complemento](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1125)". |
| `POST /custos/teto/definir` | `rotas_do_teto.py:6` | Sozinha. |
| `POST /jobs` | `rotas_do_envio.py:6` → `fila.criar`, que grava em `user_files/fila` e `estado` | Sozinha. O Envio que essa rota dispara está em [As Etapas do Envio](2-as-etapas-do-envio.md). |
| `POST /jobs/list` | `rotas_do_envio.py:10` | Sozinha. |
| `POST /jobs/get` | `rotas_do_envio.py:23` | Sozinha. |
| `POST /jobs/retry` | `rotas_do_envio.py:27` | Sozinha. |
| `POST /jobs/usar-a-chave` | `rotas_do_envio.py:31` → `limite_do_plano.usar_a_chave` (`limite_do_plano.py:52-63`). Usa a fila e pergunta quem paga (`ia_dos_cartoes.py:102-109`): a chave vem do Cofre e o login do ChatGPT vem de `chatgpt.json` (`modelo_dos_cartoes.py:20-24`, `login_do_chatgpt.py:119-123`), sem rede | Sozinha. |
| `POST /jobs/apagar-frases` | `rotas_do_envio.py:35` | Sozinha. |
| `POST /jobs/debug-bundle` | `rotas_do_envio.py:40-42` → `logs/complemento.log` | Sozinha. Se o complemento continuar existindo, o pacote tem de juntar o log da Ponte e o dele. |
| `POST /analytics/jobs` | `rotas_do_envio.py:45` → `custos.linhas` (`costs.jsonl`) | Sozinha. |
| `POST /pareamento/concluir` | `rotas_do_pareamento.py:25` → `Pareamento.concluir` (`pareamento.py:292`), com `pareamento.json`. Também mostra o aviso "conectado" na janela do Anki (`_avisar_que_conectou`, `pareamento.py:284-290`, chamado em 305), que é pulado quando não há janela | Sozinha. O aviso muda de lugar, e isso é assunto de "[Grilling: o Pareamento e a segurança sem a janela do Anki](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1126)". |
| `POST /pareamento/conferir` | `rotas_do_pareamento.py:33` → `pareamento.py:308` | Sozinha. |

### Rede, com ou sem `user_files` (13)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /ia/openai/chave` | `rotas_da_chave.py:46`, o Cofre (`chaves.py`, em `user_files/chaves`) e a nuvem da chave | Sozinha. |
| `POST /ia/openai/chave/apagar` | `rotas_da_chave.py:70` | Sozinha. |
| `POST /ia/openai/sincronizar` | `rotas_da_chave.py:104` | Sozinha. |
| `POST /ia/openai/legado` | `rotas_da_chave.py:83` | Sozinha. |
| `POST /ia/estado` | `rotas_da_chave.py:122` | Sozinha. |
| `POST /ia/chatgpt/estado` | `rotas_do_chatgpt.py:7` → `login_do_chatgpt` | Sozinha. |
| `POST /ia/chatgpt/entrar` | `rotas_do_chatgpt.py:11` → `chatgpt.iniciar(conexao.porta)`, que monta o endereço de retorno em `http://127.0.0.1:<porta>` | Sozinha, se a Ponte atender na porta do retorno. O dono da porta é assunto da issue sobre a porta 8766 citada acima. |
| `POST /ia/chatgpt/sair` | `rotas_do_chatgpt.py:15` | Sozinha. |
| `GET /auth/callback` (página) | `rotas_do_chatgpt.py:19` → `chatgpt.receber` | Sozinha, com a mesma ressalva da porta. |
| `POST /ia/modelo/estado` | `rotas_do_modelo.py:8` → `modelos`, com `modelo-dos-cartoes.json` e a lista de modelos vinda da rede | Sozinha. |
| `POST /ia/modelo/escolher` | `rotas_do_modelo.py:15` | Sozinha. |
| `POST /voz/ouvir` | `rotas_da_voz.py:37`, com a voz do Google (`voz.pedir_o_audio`, 24-27) ou da OpenAI (`voz_da_openai`, 30-34), que pega a chave da OpenAI pelo Cofre | Sozinha. |
| `POST /voz/falar` | `rotas_da_voz.py:50`, só a voz do Google (57): só rede | Sozinha. |
| `POST /ia/termos` | `rotas_dos_termos.py:4` → `termos_da_linha.ler_os_termos` (`termos_da_linha.py:93`), que anota os custos em `pasta_do_mes` (106) | Sozinha. |

A tabela tem 14 linhas porque a página `GET /auth/callback` não é uma das 42 rotas.

### Só o sistema (2)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /abrir-com-o-computador/estado` | `rotas_do_item_de_login.py:4` → `item.ligado()` | Sozinha. |
| `POST /abrir-com-o-computador` | `rotas_do_item_de_login.py:17` → `item_de_login`. O item acha o Anki pelo programa que roda o complemento: `sys.executable` (`do_computador.py:14`), passado a `deste_computador` (`item_de_login.py:62`), `aplicativo_do_anki_no_mac` (72) e `programa_do_anki_no_windows` (84) | Sozinha, porque não precisa do Anki. Mas o item muda de dono: na opção C, quem sobe com o computador é a Ponte. A Ponte também tem de saber onde está o Anki para abri-lo, sem o `sys.executable` de dentro dele. Ela só o tem se o complemento o anotou, como já faz para o abridor (`do_computador.py:21`). Isso é assunto de "[Pesquisa: abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1123)". |

### `mw` só para o perfil (4)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `GET /health` | `servidor.py:31-38`. O perfil vem de `perfil_aberto()`, que chama `no_anki.perfil_aberto(mw)` (`no_anki.py:17-20`) e lê `mw.col` e `mw.pm.name`. A atualização vem de `atualizacao.na_saude()` (`atualizacao.py:126`) | Sozinha, mas o campo `perfil` muda de sentido. Com o Anki fechado, não há perfil aberto. Saber se o Anki está aberto, e em qual perfil, é a parte 5 da pesquisa da coleção (a trava do arquivo). O contrato da saúde muda. |
| `POST /anki/profiles` | `rotas_do_perfil.py:11`. A lista vem de `colecao.perfis()`, que roda `mw.pm.profiles()` na thread principal (`no_anki.py:72-73`). Também usa `perfil_aberto` e `perfil_fixo.marcar_se_falta`, com `perfil.json` | Sozinha. A Ponte lê o `prefs21.db` da pasta base com `select name from profiles where name != '_global'`, o mesmo SQL de `qt/aqt/profiles.py:165`. Isso foi provado com o Anki aberto e fechado (ver [Os perfis](4-a-leitura-do-arquivo-e-os-perfis.md#os-perfis-sem-o-mw)). Três coisas mudam: a Ponte precisa achar a pasta base; `marcar_se_falta` não marca nada sem perfil aberto (`perfil.py:27-33`); e o `open` da resposta muda como no `/health`. |
| `POST /anki/profile` | `rotas_do_perfil.py:19`. Usa `perfis()` e `perfil_fixo.marcar`, e depois `conexao.ao_mudar_o_perfil()`. Isso chama `inicio._reagir_ao_perfil` (`inicio.py:104-113`), que prepara a coleção (`_preparar_a_colecao`, 69): uma gravação | Marcar o perfil, a Ponte faz sozinha. Preparar a coleção do novo perfil espera a hora de gravar. |
| `POST /anki/responde` | `rotas_do_perfil.py:45` → `colecao.perfis()` na thread principal. A rota responde "a thread principal do Anki está viva?" (ADR 0019, `docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md:7`) e não exige assinatura (`servidor.py:67`) | Muda de sentido. O abridor passa a perguntar à Ponte, e "o Anki responde" vira "o Anki está aberto" (parte 5 da pesquisa da coleção). Só se pergunta ao `mw` com o Anki aberto. |

### Leituras da coleção pelo `mw` (5)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /anki/decks` | `rotas_dos_baralhos.py:12` → `baralhos.nomes_dos_baralhos` (`baralhos.py:78`) → `ColecaoDoAnki.nomes_dos_baralhos` (`no_anki.py:137-138`, `decks.all_names_and_ids()`) | Sozinha com o Anki fechado: `select id, name from decks`, trocando `\x1f` por `::` nos nomes. **Provado igual.** |
| `POST /anki/stats/decks` | `rotas_dos_baralhos.py:20` → `numeros_dos_baralhos` (`baralhos.py:131`) → `_numeros_de_um_baralho` (83) → `cartoes_do_baralho` (`no_anki.py:140`), em `_cartoes_do_baralho` (`no_anki.py:282-295`, o SQL em 287-290) e os nomes dos campos em 264-268. A classificação é `card_bucket_from_values` (`normalizacao.py:349-356`) | Sozinha com o Anki fechado. **Provado igual.** O leitor do arquivo precisa da colação para ler `fields`. |
| `POST /anki/vocabulary` | `rotas_dos_baralhos.py:27` → `baralhos.vocabulario` (`baralhos.py:184`), com as mesmas leituras | Sozinha com o Anki fechado. **Provado igual**: 17 palavras, 6 Maduras e o filtro `status`. |
| `POST /anki/note-types` | `tipo_proprio.py:67` → `tipos_da_pessoa` (62) → `tipos_de_nota` (`no_anki.py:159-160`, `models.all()`). Passa por `_gravando`, então também recusa durante a sincronização | Sozinha com o Anki fechado: tabelas `notetypes` e `fields`, com a colação. Essas tabelas foram lidas nos experimentos da prévia e do Vocabulário, mas a rota não foi rodada de ponta a ponta. |
| `POST /anki/card-preview` | `previa_do_cartao.py:137`, em três casos. (1) **A nota gravada** (`guid`): `previa_da_nota` (80) → `nota_gravada` (`cartoes_do_anki.py:28-39`) → `renderizado` (15-25: `new_note`, depois `ephemeral_card(0).render_output()`) → `_para_a_pagina` (42) → `arquivo_de_midia` (`cartoes_do_anki.py:42-49`), que abre o arquivo em `colecao.media.dir()`. (2) **O exemplo no tipo da Conexão**: `previa_do_exemplo` (61) → `tipo_de_nota.garantir` (`tipo_de_nota.py:166-168`), que **grava** (cria o tipo se falta), e depois `renderizado`. (3) **O exemplo no tipo próprio**: `previa_no_tipo_da_pessoa` (68), que lê os campos e chama `renderizado` | Sozinha com o Anki fechado, **com a biblioteca `anki`** e uma coleção própria (ver [A prévia fora do Anki](3-a-biblioteca-anki-e-a-previa.md#a-prévia-fora-do-anki)). Caso 1: **provado igual**; a mídia é um arquivo comum em `<perfil>/collection.media/` (`pylib/anki/media.py:24-25`). Caso 2: tem de deixar de gravar. Se o tipo existe no arquivo, a Ponte renderiza o que está lá, com a Frente que a pessoa escolheu; se não existe, renderiza `tipo_de_nota.definicao`. Caso 3: o mesmo caminho do caso 1 (ler o tipo do arquivo e renderizar na coleção própria), mas não foi rodado de ponta a ponta. |

### Gravação (1)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /anki/card-front` | `rotas_da_frente.py:13` → `tipo_de_nota.trocar_a_frente` (`tipo_de_nota.py:171-179`) → `criar_tipo_de_nota` (`no_anki.py:183`) ou `trocar_o_modelo` (`cartoes_do_anki.py:56`). Pode responder `409 note_type_changed` (`rotas_da_frente.py:22-23`) | **Espera a hora de gravar.** A Ponte guarda a Frente pedida em `user_files` e a aplica quando o Anki abre. A prévia mostra a Frente pendente. O 409 só se descobre ao gravar, a não ser que a Ponte confira os campos antes, pelo arquivo. |

### O próprio Anki: a janela ou o processo (5)

| Rota | Depende hoje de | Na Ponte, e o que muda |
|---|---|---|
| `POST /anki/profile/open` | `rotas_do_perfil.py:34` → `trocar_para_o_perfil_fixo` (`no_anki.py:84-85, 114-135`), que chama `mw.unloadProfile`, `mw.showProfileManager`, `mw.pm.load` e `mw.onOpenProfile` | **Precisa do Anki aberto.** Com o Anki fechado, a rota vira "abrir o Anki no perfil marcado". O Anki aceita o perfil na linha de comando com `-p` (`qt/aqt/__init__.py:490-491`). Isso é assunto da pesquisa de abrir o Anki para gravar. Com o Anki aberto em outro perfil, a troca continua sendo coisa do complemento. |
| `POST /anki/browse` | `previa_do_cartao.py:148` → `abrir_no_navegador` (`cartoes_do_anki.py:146-152`), que chama `aqt.dialogs.open("Browser", mw, …)` | **Precisa do Anki aberto**, porque o Navegador é uma janela do Anki. Na Ponte, há duas saídas: abrir o Anki e depois o Navegador (pesquisa de abrir o Anki; "[Protótipo: o que a extensão mostra com a Ponte (Anki fechado, abrindo, gravando, fechando)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1130)"), ou oferecer a rota só com o Anki aberto. |
| `POST /atualizacao/agora` | `rotas_da_atualizacao.py:2` → `Atualizacao.verificar` (`atualizacao.py:93`) → `AnkiWebDoAnki` (`atualizacao_do_anki.py:11`; `pronto`, `ha_versao_nova` e `instalar` em 25-54), que usa `aqt.addons.fetch_update_info`, `download_and_install_addon` e `mw.addonManager` | **Precisa do Anki aberto**: é o atualizador de complementos do Anki. A Ponte precisa de um atualizador próprio; isso é assunto de "[Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124)". O complemento pode continuar no atualizador do Anki. |
| `POST /atualizacao/reiniciar` | `rotas_da_atualizacao.py:6` → `fechar_o_anki` (`atualizacao_do_anki.py:83-91`), que roda `mw.close` na thread principal | **Precisa do Anki aberto.** Reiniciar a Ponte é outra coisa (a pesquisa da atualização da Ponte e "[Grilling: atualização automática e versões casadas da Ponte, do complemento e da extensão](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1128)"). Fechar o Anki depois de gravar é assunto da pesquisa de abrir o Anki. |
| `POST /pareamento/comecar` | `rotas_do_pareamento.py:21` → `Pareamento.comecar` (`pareamento.py:214-227`), que mostra o código pela `NaTelaDoAnki` (`janela.py:210-221`, ligada em 226). Sem janela, responde `503 pairing_unavailable` (`pareamento.py:216-217`) | **Precisa da janela do Anki.** Na Ponte, o código aparece em outro lugar; isso é assunto do grilling do Pareamento sem a janela do Anki. |

A conta: 12 + 13 + 2 + 4 + 5 + 1 + 5 = 42.
