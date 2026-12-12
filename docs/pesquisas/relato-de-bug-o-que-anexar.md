# O que anexar ao relato para reproduzir o bug, e como limpar dados pessoais

Pesquisa do ticket "O que anexar automaticamente para reproduzir o bug, e como limpar dados pessoais", do mapa "Reportar bug sem fricção" (#954). Só leitura do repo: nada foi implementado. O repo é **público**, então tudo o que entra numa issue vira público para sempre.

## Resposta curta

1. **Hoje a extensão quase não guarda erro.** Os erros vão para o `console` e somem quando o service worker dorme ou a aba fecha (só 13 chamadas de `console.warn`/`console.error` em `background.js`, `lib/` e `painel/`, e nenhuma grava em lugar nenhum). Para o relato ter "erros recentes", **alguma coisa precisa passar a guardar um pequeno anel dos últimos erros** (decisão do dono; ver o ticket de rastreio de erros). Sem isso, o relato leva só o estado e o que a pessoa escreveu.
2. **Limpar por lista de permitidos, não por lista de proibidos.** O relato só leva campos de uma lista fechada e de tipos simples (versão, nome da tela, códigos, números, "sim/não"). Tentar "apagar o que parece dado pessoal" de um texto livre falha em silêncio.
3. **O repo já tem o que uma IA precisa para virar teste:** o harness e2e (`e2e/`) liga a extensão num Chromium limpo com falsos do Anki, do Gemini e do Google e páginas de teste locais. O relato deve falar a língua dele: **qual tela, qual Fonte (site/player), qual código de mensagem, em qual estado de configuração**. Com isso uma IA monta o teste sem ver a frase de ninguém.
4. **O que a pessoa escreve é o campo mais perigoso** (ela pode colar a frase, o e-mail, a URL). Por isso a prévia antes de enviar é obrigatória e a descrição é a única parte de texto livre (assunto do protótipo da caixinha).

## O que o repo já registra hoje (e o que é pessoal)

| Fonte no repo | O que tem | Pessoal? |
|---|---|---|
| `manifest.json`, `chrome.runtime.getManifest().version` | versão da extensão (hoje 5.0.1) | não |
| `pm_auto_miner_last_event` (`lib/mineracao-automatica-decisao.js`, função `registrar`) | `at`, `action`, `reason`, `lang`, mas **também `texto` (a frase), `contexto` (Fonte, Título, Detalhe) e `phraseId`** | **sim**: só `at`, `action`, `reason`, `lang` podem sair |
| `pm_auto_miner_settings`, `pm_auto_miner_daily`, `pm_auto_miner_state_view` | ajustes e contadores da Mineração automática (ligada, limite, quantas hoje) | não, se só números e "ligada/desligada" |
| `pm_envio`, `pm_anki_ids_dos_envios`, `pm_anki_custos`, `pm_anki_baralhos`, `pm_anki_vocabulario` | estado do Envio, custos, nomes de Baralhos, vocabulário | **sim** (nomes de Baralho, palavras que a pessoa conhece); só estágio e contagens podem sair |
| `pm_boas_vindas`, `pm_anki_ja_conectou` | em qual passo a pessoa parou | não |
| `pm_atalho`, `pm_atalho_legenda` | os atalhos gravados | não |
| `pm_chave_openai`, a chave do Gemini, `pm_firebase_auth`, `pm_user_info` | chaves, sessão, nome, e-mail, foto | **sim, nunca** |
| `frases` (Histórico) | as Frases mineradas | **sim, nunca** (ADR 0002) |
| `GET /health` da Conexão com o Anki (`complemento/`) | versão da Conexão, perfil, coleção (o contrato está em `complemento/contrato/exemplos.json`) | perfil e coleção podem ter nome: só a versão e o "respondeu ou não" saem |
| `POST /jobs/debug-bundle` (`complemento/diagnostico.py`) | pacote de diagnóstico de **um Envio**: pedido, estado, custos, arquivos, **`logTail` (as últimas 200 linhas do log)** | **sim**: o pedido traz o nome do Baralho e o log pode ter texto de cartão; **não serve como está** para um relato público |
| `lib/voz/catalogo.js` (Voice) | cada mensagem que a pessoa vê tem um **código estável** (ex.: `MIN-03` "Não deu para minerar", `MIN-04` "Nenhuma legenda na tela") | não: é a melhor chave para dizer "qual erro a pessoa viu" |

Achado que muda o desenho: o único "último evento" que o repo guarda hoje **mistura a frase com o motivo**. Quem montar o relato precisa copiar campo a campo da lista de permitidos, nunca serializar o objeto inteiro.

## O que anexar (lista de permitidos proposta)

Tudo abaixo é calculado pela extensão no momento do clique, sem pedir nada à pessoa.

| Campo | Exemplo | Por que ajuda | Risco |
|---|---|---|---|
| Versão da extensão | `5.0.1` | saber se já foi corrigido | nenhum |
| Versão do Chrome e sistema | `Chrome 131`, `Windows`/`Mac`/`Linux` (de `navigator.userAgentData`, sem o resto do user agent) | bugs de uma plataforma | baixo |
| Tela de onde veio | `overlay`, `painel/frases`, `painel/anki/custos`, `popup`, `minerar-foto` (o hash da rota **só se for um nome de tela conhecido**) | a IA sabe qual spec abrir | nenhum, se a lista for fechada |
| Fonte do site/player | `youtube`, `netflix`, `primevideo`, `max`, `disneyplus`, `starplus`, `kinopoisk`, `web` (o campo `fonte` de `lib/contexto-do-site.js`; nunca o endereço) | reproduzir no player certo | baixo; `web` em vez do domínio |
| Idioma | `en`, `ru` | Ajustes de envio e Mineração automática são por Idioma | nenhum |
| Estado da Mineração | Mineração automática ligada ou não, quantas hoje, limite, `action` e `reason` do último evento | reproduzir a decisão | nenhum, sem `texto` nem `contexto` |
| Configuração pela metade | passo das Boas-vindas, "já conectou ao Anki" sim ou não | muitos bugs são de quem não terminou | nenhum |
| Conexão com o Anki | respondeu ou não, versão da Conexão, quantas outras pastas do PerpetualMiner o Anki tem em `addons21` (só o número), estágio do último Envio, quantos cartões e quantos falharam | bugs de Envio | nenhum, sem nomes |
| Código da última mensagem mostrada | `MIN-03` | diz o erro sem copiar texto | nenhum |
| Últimos erros | para cada um: código curto, nome do arquivo e linha **do pacote da extensão** (`lib/historico.js:120`), sem a mensagem livre | uma IA acha o ponto | baixo; a mensagem de erro pode ter texto da página, então **fica de fora**, ou passa pelo filtro abaixo |
| Id do último erro capturado | `a1b2c3` | liga o relato ao rastreio de erros, se o dono escolher um (ticket de rastreio) | nenhum |
| Hora | UTC, arredondada ao minuto | cruzar com o log da loja | nenhum |
| O que a pessoa escreveu | texto livre | é o relato | **alto**; só passa depois da prévia, com o filtro abaixo |

**Nunca anexar, nem com prévia:** Frases e o Histórico, o texto da legenda ou da seleção, URL (nem domínio nem caminho), título da aba, Título e Detalhe do Contexto, nomes de Baralho e de perfil, palavras do Vocabulário, chaves de API, tokens, cookies, e-mail e nome da conta, identificador da conta, endereços IP, o conteúdo do `logTail` do Anki.

## Como limpar o texto livre e os erros

Duas defesas, nesta ordem:

1. **Antes de sair, no navegador (determinística).** O filtro só roda no campo de texto livre e nas mensagens de erro, e **tira, em vez de mascarar**: sequências que parecem URL (`https?://`, `www.`), e-mail, `chrome-extension://`, caminhos de arquivo (`C:\`, `/home/`, `/Users/`), chaves (`sk-…`, `AIza…`, e qualquer sequência longa de letras e números sem espaço) e textos entre aspas longos. É um filtro de "reduzir dano", não de garantia: ele pega os formatos óbvios.
2. **Antes de virar issue, no intermediário (segunda barreira).** O Worker repete o mesmo filtro (a extensão pode estar adulterada), corta o tamanho e tira menções `@`. Se o texto livre ficar com algo suspeito depois do filtro, o relato entra com a etiqueta `revisar-antes-de-publicar` **e fica numa fila privada**, em vez de ir direto para uma issue pública. (Se o dono não quiser uma fila privada, o relato suspeito simplesmente é recusado com um aviso.)

E uma terceira defesa que não é código: **a pessoa vê a prévia exata do que vai sair** e pode apagar qualquer item antes de enviar. Isso é também o que a política de dados da loja pede (consentimento dentro da interface; ver a pesquisa sobre o intermediário).

## O que a suíte e2e precisa para virar teste

Fonte: `docs/testes.md` e `.claude/skills/e2e-suite/SKILL.md`.

- A extensão sobe num perfil limpo do Chromium (`e2e/fixtures.js`), com o Anki, o Gemini e o Google **falsos** (`e2e/fakes/`), a rede bloqueada fora deles e o relógio parado (`e2e/relogio-parado.js`). Então o relato não precisa de nada que dependa da máquina de quem relatou.
- As páginas de teste locais (`e2e/pages/`: `player.html`, `texto.html`, `sem-video.html`, `player-em-iframe.html`) substituem o site real. O campo "Fonte" diz qual imitar; para sites sem imitação (`web`), a IA vai precisar criar uma página nova em `e2e/pages/`.
- O estado vem de `chrome.storage.local`. Os testes confirmam o resultado com `estadoFinal(extensao, { chave: valor })` (`e2e/estado-final.js`). O relato, então, deve trazer as **chaves e valores simples** que importam (a lista de permitidos acima já é isso).
- O Envio vem dos falsos da Conexão (`fakes.anki.moverEnvio`, `concluirEnvio`): o relato diz o estágio e as contagens, e a IA reproduz o estado com eles.
- Para o recurso novo, o `AGENTS.md` exige teste em `e2e/` e que nenhum teste chame o `gh` de verdade: o Worker e o `gh` entram como falsos.
- **Lacuna:** o relato de um bug que só acontece num site real (a legenda de um player que mudou o HTML) não vira teste sem um **trecho do HTML da legenda**. Isso é conteúdo de página e pode ter texto da pessoa ou do vídeo. Proposta: o relato leva **só a forma** (nomes de classe e atributos do elemento da legenda, sem o texto); esse item vai à página de perguntas, porque é o que mais ajuda a IA e o que mais perto chega de dado de página.

## O que ficou sem conferir

- Não rodei a extensão para ver os erros que ela produz de fato; a lista de "erros recentes" é por leitura do código.
- Não medi quanto espaço um anel de 20 erros ocupa em `chrome.storage.local` (a extensão já usa `unlimitedStorage`).
- O filtro de texto livre não foi testado contra dados reais: é uma proposta para a spec, com teste de propriedades (nenhuma saída contém `://`, `@`, nem sequência longa sem espaço).

## Fontes

- No repo: `manifest.json`, `lib/mineracao-automatica-decisao.js`, `lib/mineracao-do-dia.js`, `lib/contexto-do-site.js`, `lib/voz/catalogo.js`, `complemento/diagnostico.py`, `complemento/contrato/exemplos-do-diagnostico.json`, `docs/testes.md`, `.claude/skills/e2e-suite/SKILL.md`, `.agents/skills/verify-perpetualminer/features/README.md`, `docs/adr/0002-so-frases-sobem-para-a-nuvem.md`, `docs/loja/permissoes.md`.
- [FAQ de dados do usuário da Chrome Web Store](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq): o que conta como dado do usuário (inclui conteúdo de sites, atividade de navegação, URLs, cookies).
