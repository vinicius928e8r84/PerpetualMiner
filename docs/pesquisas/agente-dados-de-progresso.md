# Que dados existem hoje para o tutor, a retrospectiva e o caminho da pessoa, por Idioma

Pesquisa do ticket #1048 (mapa #1035). Só o código deste repo, no commit `28ba6985` da `main`, lido em **2026-12-10**; nenhum dado de pessoa real foi aberto. Cada afirmação cita `arquivo:linha` nesse commit. Complementa `docs/pesquisas/medir-uso-da-extensao.md` (contadores enviados a um servidor); aqui a pergunta é o que **já está guardado** e quem lê.

**"Desde"** é a data do commit que trouxe o dado (`git log --reverse -S`). O repo começa em 2026-08-30 (`7c4464cf`, "v5.0"): "desde 2026-08-30" quer dizer "já no primeiro commit". Para cada pessoa, o dado só existe desde que ela usa uma versão que o grava.

## Resposta curta

- **O Histórico é a fonte rica.** Cada Frase tem texto, Idioma, Contexto, Termos, se veio da Mineração automática, e um `id` que é o instante da mineração em ms. Já responde "quanto, quando, de onde e em que Idioma", por dia, mês e ano. Com Conta, a Nuvem tem as mesmas Frases.
- **Mas o Histórico esquece.** Apagar tira a Frase; o rastro da exclusão dura 30 dias. Quem limpa a lista depois de enviar some da retrospectiva.
- **O Envio deixa uma ficha sem prazo** na Conexão com o Anki: data, Idioma, Baralho, Cartões pedidos, criados e com falha, ids das Frases que chegaram, e o custo com data. O texto sai em 30 dias. Dá "Cartões por mês, por Idioma" e "quanto custou", mesmo de Frases já apagadas.
- **Do Anki só se lê a foto de agora**: tipo e intervalo de cada Cartão (Novo, Recente, Maduro), o id da nota (= data de criação) e os campos. **Nenhum código lê as revisões do Anki**, e a extensão guarda só a última leitura. "Quantas palavras amadureceram este mês" não tem dado.
- **O caminho da pessoa quase não existe.** A Boas-vindas guarda o que foi pulado, se terminou e o primeiro Envio, sem data; o passo onde parou é recalculado do estado atual. Ajustes guardam só o valor de agora. O único registro com hora: os últimos 20 erros e 30 passos, na máquina, que só saem num relato aceito.

## Onde mora e quem lê

| Lugar | O que tem | Quem lê |
|---|---|---|
| `chrome.storage.local` | Histórico (`frases`), ajustes, contadores do dia, caches do Anki, Boas-vindas, erros | Painel, popup, service worker e content scripts (`background.js:6-10`, `TRUSTED_AND_UNTRUSTED_CONTEXTS`) |
| Nuvem: `usuarios/{uid}/frases/{id}`, `usuarios/{uid}/meta/deleted` | Frases e rastro das exclusões, só com Conta | Só a própria Conta (`docs/seguranca/firestore.rules:4-6`); **só Frases sobem** (ADR 0002) |
| Nuvem: `ranking/{idioma}_{uid}` (`lib/ranking.js:10`) | Quiz de nível de quem topou o ranking | Qualquer Conta com login (`firestore.rules:8-9`, ADR 0020) |
| `user_files` do complemento (`fila`, `estado`, `custos`, `logs`; `complemento/pasta_de_dados.py:7-13`) | Pedidos, estados, fichas, custos, log | A Conexão, só para navegador pareado (ADR 0011) |
| Coleção do Anki | Cartões | A Conexão, por SQL (`complemento/no_anki.py:282-295`) |

Nada de uso vai a servidor sem ação da pessoa: os contadores de `medir-uso-da-extensao.md` não estão no código.

## 1. Histórico e Frases

Nasce em `background.js:197-205` e só `lib/historico.js` grava (trava `pm-historico`). Todos os campos sobem para a Nuvem dentro da Frase (`lib/nuvem-do-firestore.js:139-141`).

| Campo | Formato | Desde |
|---|---|---|
| `id` | `max(Date.now(), maior id + 1)`: o instante da mineração em ms (`lib/historico.js:11-14`) | 2026-08-30; o "+1", 2026-09-15 (`0064708f`) |
| `data` | `dd/mm/aaaa`, fuso da máquina (`background.js:199`) | 2026-08-30 |
| `idioma` | `'Inglês'` ou `'Russo'`, detectado pelo alfabeto (`lib/idioma.js:6-13`); Frase sem o campo é detectada (`lib/idioma.js:23-25`) | 2026-08-30 |
| `streaming`, `contexto` | Fonte (nome antigo) e `{fonte, titulo, detalhe}` (seção 2) | 2026-08-30 |
| `keywords`, `autoKeyword` | Termos; `true` se escolhidos pelo produto (`background.js:81`, `:210`) | 2026-08-30 |
| `autoMiner`, `autoMinerReason` | só na Frase da Mineração automática (`lib/mineracao-automatica-decisao.js:30-34`) | 2026-08-30 |
| `status: 'exported'` | Enviada ao Anki, **sem data** (`lib/historico.js:65`); a marca se junta entre computadores (`lib/sincronizacao.js:76-95`) | 2026-08-30 |

Não guarda: quando foi editada ou enviada, Nível ou Frente usados, as Frases apagadas.

- Frase importada (`.txt`, Minerar frases) ganha `id` da hora da importação (`lib/historico.js:17-19`).
- Apagar é definitivo (`lib/historico.js:40-44`). O rastro (`meta/deleted`, `pm_del_` no `chrome.storage.sync`) vence em 30 dias (`lib/historico.js:118-119`, `:128-134`).
- Frases de antes da Conta sobem na primeira sincronização (`lib/sincronizacao.js:214-217`). A leitura da Nuvem descarta a hora de criação e mudança do documento (`lib/nuvem-do-firestore.js:127-137`).
- Sem Conta, o Histórico só existe naquele computador.

## 2. Contexto e Fonte

`{fonte, titulo, detalhe}`; Título é a obra ou página, Detalhe o episódio, capítulo ou canal (`glossary.md`). Fontes gravadas: `youtube`, `netflix`, `primevideo`, `max`, `disneyplus`, `starplus`, `kinopoisk` (`lib/contexto-do-site.js:4-55`); `web` fora deles (`:123`); `pdf` ou `web` na seleção (`lib/mineracao.js:8-17`); `livro` na foto (`bookreader/bookreader.js:13`, `:420`); `manual` ou o que a pessoa digitar no Painel (`painel/painel-minerar-frases.js:7`, `:221`); `importado` no `.txt` (`lib/txt-de-frases.js:4`, `:36`); `auto` na automática sem Fonte (`lib/mineracao-automatica-na-pagina.js:82`). A pessoa reescreve o Contexto de uma ou várias Frases, sem histórico (`painel/painel-frases-acoes.js:184-216`). Desde 2026-08-30.

## 3. Vocabulário

Não é guardado: a Conexão o **calcula na hora** dos Cartões do Baralho do Idioma.

- `POST /anki/vocabulary`: por palavra ou Termo, `cards`, `new`, `recent`, `mature`, `status` (`new`, `recent`, `mature`, `mixed`, `seen`) e `generatedAt` (`complemento/baralhos.py:184-198`; `complemento/normalizacao.py:161-189`). Rota desde 2026-08-30; lida da coleção pela Conexão desde 2026-10-05 (`c132b218`).
- Caches, só a última leitura, na máquina: `pm_anki_vocabulario` do Painel (`painel/painel-anki-baralhos.js:5`, desde 2026-09-30) e `pm_auto_keyword_vocab_en`/`_ru` da Mineração automática, com `deckName` e `createdAt` (`lib/vocabulario-da-mineracao.js:7`, `:76`).

**Não há série no tempo**: Maduras hoje, sim; no mês passado, não.

## 4. Mineração automática

Por Idioma, só na máquina, desde 2026-08-30 (`lib/mineracao-do-dia.js:10-15`): `pm_auto_miner_settings` (ligada, limite); `pm_auto_miner_daily`, **só o dia de hoje**, zerado na virada (`lib/mineracao-do-dia.js:42-51`); `pm_auto_miner_last_event`, **só o último** evento, com motivo e Contexto (`lib/mineracao-automatica-decisao.js:57-68`). Os dias passados se contam pelo `autoMiner` das Frases; os pulos não ficam.

## 5. O que o Envio registra

Em `user_files` do complemento, só no computador do Anki (ADR 0002, ADR 0009). Envio dentro da Conexão desde 2026-10-18 (`1f17c74a`).

| Registro | Formato | Prazo |
|---|---|---|
| Pedido `fila/{jobId}.json` | `lang`, `deckName`, `imageSource`, `nivel`, `tts`, `createdAt` com fuso, `entries` com `phraseId` e `line` (`complemento/pedido_do_envio.py:154-167`; `complemento/fila_do_envio.py:160-180`) | 30 dias após terminar (`complemento/retencao_dos_envios.py:9`, `:55-64`, `:106-111`) |
| Estado `estado/{jobId}.json` | `status`, `stage`, `successful/failed/duplicatePhraseIds`, `lastError`, `updatedAt`, e por Cartão `phraseId`, `status`, `error` (`complemento/fila_do_envio.py:124-136`) | 30 dias |
| **Ficha** `custos/{jobId}/ficha.json` | `createdAt`, `lang`, `deckName`, `status`, `requestedCards`, `successfulCards`, `failedCards`, `lastError`, `successfulPhraseIds`, `duplicatePhraseIds` (`complemento/custos.py:199-240`) | **sem prazo**: gravada antes de apagar o resto (`retencao_dos_envios.py:76-79`, `:106-107`); desde 2026-11-10 (`652cd4b7`) |
| `custos/{jobId}/costs.jsonl` | por gasto: `date`, `type` (`tokens`, `plan_tokens`, `image`, `image_pipeline`, `terms_tokens`, `correction_tokens`, `tts`), `model`, `cost_usd`, e o Termo em `keyword` no texto e na imagem (`engine/cost_tracker.py:34-101`; `complemento/custos.py:163-168`) | sem prazo (`retencao_dos_envios.py:128`); os copiados da conexão antiga vêm sem o Termo (`complemento/passagem_das_copias.py:85-124`) |
| `logs/complemento.log` | texto, 4 arquivos de 512 KB em giro (`complemento/registro.py:35-50`) | o giro apaga |

Leitura: `POST /jobs/list` (fila e fichas, `complemento/envios_dos_custos.py:33-60`) e `POST /analytics/jobs` (por Envio, com custo, filtrado por período e Idioma; `complemento/custos.py:242-252`), já usados pelo Painel (`lib/pedido-ao-anki.js:145`, `:159`). `POST /jobs/apagar-frases` tira os textos dos pedidos antes dos 30 dias, não os ids (`complemento/fila_do_envio.py:261-286`).

A ficha dá **o dia em que cada Frase chegou ao Anki**, mesmo apagada do Histórico; com o `id` da Frase, dá **o tempo entre minerar e enviar**. Depois de 30 dias some a ligação Cartão → Frase; o `guid` da nota é um hash de `jobId` e do Cartão (`complemento/envio.py:31-32`), e nenhum código a refaz.

## 6. O que a Conexão lê do Anki

Uma consulta SQL: `select c.nid, c.type, c.ivl, n.mid, n.flds` dos Cartões do Baralho e sub-baralhos (`complemento/no_anki.py:282-295`).

- **Etapas:** tipo 0 é `new`; 1 ou 3, `learning`; intervalo ≥ 21 dias, `mature`; o resto, `young` (`complemento/normalizacao.py:348-355`). `learning` e `young` viram Recente (`:196`).
- **`POST /anki/stats/decks`**, por Baralho e `lang`: `notes`, `cards`, `new`, `learning`, `young`, `mature`, `reviewed`, `maturePct`, termos únicos, `generatedAt` (`complemento/baralhos.py:83-111`, `:131-144`). Rota desde 2026-08-30, pela Conexão desde 2026-10-05. Cache só da última leitura em `pm_anki_baralhos` (`painel/painel-anki-baralhos.js:4`).
- **Criação:** o id da nota (ms) sai como `created` (`complemento/baralhos.py:73`), hoje só para ordenar (`complemento/normalizacao.py:328`). Dá Cartões criados por mês, inclusive os que não vieram do PerpetualMiner.
- **Por Idioma:** um Baralho por Idioma nos Ajustes de envio (`lib/ajustes-de-envio.js:33-36`).
- **Não se lê:** revisões (`grep -r revlog` não acha nada no repo), próxima revisão, lapsos, tempo, facilidade, nem o `guid` que separa os Cartões do PerpetualMiner. A via técnica existe (a Conexão já consulta a coleção com `colecao.db.all`, `no_anki.py:288`); o esquema do Anki **não foi conferido** (fora do repo).

## 7. Boas-vindas, ajustes, erros

| Dado | Formato | Desde |
|---|---|---|
| `pm_boas_vindas` | `{agoraNao, concluida, lembreteOculto, primeiroEnvio: {corpo, chegou, guid}}`, sem datas (`lib/configuracao.js:191-213`; criado em `background.js:38-41`) | `agoraNao` 2026-09-15; `lembreteOculto` 2026-09-29; `primeiroEnvio` 2026-11-06 |
| Passo onde parou | **não guardado**: o primeiro dos 9 passos que o estado atual não cumpre (`lib/configuracao.js:12-22`, `:162`) | — |
| `ankiBridgePresets` | por Idioma: Baralho, imagem, voz, Nível, Frente, e `versao`, que conta as gravações (`lib/ajustes-de-envio.js:121-128`) | 2026-08-30 |
| Atalhos, tema, Conta, chaves | só o valor de agora | vários |
| Quiz de nível | **não fica na máquina**; vai ao `ranking` só se a pessoa topar (`lib/ranking.js:16-21`) | 2026-11-06 |
| `pm_log_erros` | últimos **20** erros: contexto, arquivo, linha, mensagem, `vezes`, `quando` (`lib/log-recente.js:4`, `:30-43`) | 2026-12-02 (`161a3d41`) |
| `pm_log_trilha` | últimos **30** passos `{tipo, codigo, quando}`: telas do Painel (`painel/painel-shell.js:85`), mensagens na página (`content.js:128`), `MINERAR`, `ENVIAR_AO_ANKI`, `LER_FOTO` (`background.js:96-100`, `painel/painel-envio.js:42`, `bookreader/bookreader.js:237`) | 2026-12-02 |

Erros e trilha ficam na máquina e só saem num relato aceito (ADR 0061). Nenhum ajuste guarda quando mudou nem o valor anterior.

## Perguntas de progresso que já têm resposta

Por Idioma, sem dado novo: (1) Frases mineradas por dia, semana, mês e ano (as que ainda estão no Histórico); (2) de onde: Fonte, obra, episódio; (3) escolha da pessoa contra automático (`autoMiner`, `autoKeyword`); (4) que Termos, com data; (5) quantas já foram para o Anki e quantas esperam; (6) Cartões criados, falhas e custo por mês (fichas, `/analytics/jobs`); (7) tempo entre minerar e enviar; (8) Baralho agora: Novo, Recente, Maduro, % Maduro; (9) Vocabulário agora: "você tem 312 palavras Maduras"; (10) Cartões criados no Anki por mês (id da nota).

## Números de retrospectiva já possíveis

| Número | De onde | Desde | Ressalva |
|---|---|---|---|
| Frases mineradas, dia mais forte, sequência de dias | `id`, `idioma` | 2026-08-30 | conta para baixo quem apaga; importadas contam na importação |
| Fontes, obras e episódios mais minerados | `contexto` | 2026-08-30 | só onde o player deu Título e Detalhe |
| Automática contra escolhida; Termos minerados | `autoMiner`, `keywords` | 2026-08-30 | — |
| Cartões enviados no período | fichas | sem prazo desde 2026-11-10; antes, só o que a retenção ainda não apagou | — |
| Custo no período | `costs.jsonl` | 2026-10-18 | antigos sem o Termo |
| Novo, Recente, Maduro, % Maduro, palavras Maduras | `/anki/stats/decks`, `/anki/vocabulary` | 2026-10-05 | retrato de **hoje**, não do período |
| Cartões criados no Anki por mês | id da nota | dado do Anki, cobre a coleção | inclui Cartões de fora do PerpetualMiner |
| Nível e quiz | Ajustes de envio, `ranking` | 2026-11-06 | quiz só se topou o ranking |

## O que o produto sabe do caminho da pessoa

- **Boas-vindas:** o passo que falta agora, os pulados, se concluiu, se o primeiro Envio chegou. **Não** sabe quando chegou a cada passo nem quanto tempo ficou.
- **O que usa, agora:** automática e limite por Idioma; Nível, Frente, imagem, voz; Conta; IA dos cartões; chave do Gemini; atalhos; Fontes e foto (`livro`) pelo Histórico. **Não** sabe desde quando, nem o que desligou.
- **Erros:** 20 erros e 30 passos com hora, na máquina; erro de cada Envio e Cartão na Conexão (`lastError` sem prazo na ficha).
- **Onde travou no estudo:** nada, sem as revisões do Anki.

## O que pede dado que ninguém guarda

| Pergunta | Falta | Onde caberia (indicação) |
|---|---|---|
| Maduras no tempo, revisões por dia, dias de estudo, acertos | revisões do Anki ou uma foto diária das leituras | Conexão |
| Onde travou no estudo | lapsos por Cartão e o `guid` para separar os do PerpetualMiner | Conexão |
| Total minerado na vida, com as apagadas | registro que sobreviva ao Apagar | extensão; na Nuvem, rever ADR 0002 |
| Data do envio no Histórico | data junto de `exported` | hoje só a ficha |
| Instalação, data de cada passo, tempo até o primeiro Cartão | datas | `pm_boas_vindas` |
| Automática nos dias passados, pulos e motivos | contagem por dia | `pm_auto_miner_daily` |
| Mudanças de ajuste e valor anterior (o "desfazer" do agente) | registro de mudanças | ver #1047 |
| Linhas vistas e não mineradas, tempo de vídeo | nada registrado | — |
| Progresso visto de outro computador | Envios, custos e Anki não sobem | ADR 0002 |
| Quiz de quem não topou o ranking | nada fica | `pm_boas_vindas` |

## O que muda no mapa #1035

- **"Agente que acompanha o caminho da pessoa"** (`## Not yet specified`) fica concreto: hoje ele vê só o estado atual (Boas-vindas, ajustes, Baralho), o Histórico e as fichas. Para "por onde passou e onde travou" falta registrar no tempo: passos com data, mudanças de ajuste, revisões do Anki.
- **Ticket candidato** (não criado): a Conexão lê as revisões do Anki por Baralho (revisões por dia, lapsos, Maduros no tempo). Sem isso, tutor e retrospectiva mostram progresso de mineração e de Cartões, não de estudo.
- **Ticket candidato** (não criado): guardar a série e os eventos do caminho (foto diária de Novo, Recente, Maduro por Idioma; data de cada passo; contagem diária da automática; total que sobreviva ao Apagar), decidindo para cada item se sobe (ADR 0002).
- **Retrospectiva honesta** começa na data do dado mais antigo que tiver e diz isso: Cartões enviados sem prazo só desde 2026-11-10.
