# Publicação diária na Chrome Web Store

O workflow `.github/workflows/publicar-na-loja.yml` roda assim que o workflow `Commit verde` termina com sucesso na `main` (como o envio ao AnkiWeb), todo dia às 08:30 UTC (que também reenvia o que ficou esperando uma revisão) e sob demanda (Actions › Publicação na loja › Run workflow, só na `main`). O código é `scripts/ci/publicar-na-loja.js`.

## O que ele decide

Ele publica só quando as três condições valem, e, quando não envia, diz o motivo no resumo da execução (a seção “Como a rodada termina”):

1. **A `main` mudou** desde a última versão enviada. A última versão enviada é a maior tag `extensao/vX.Y.Z`, e "mudou" quer dizer que a ponta da `main` é outro commit que o dessa tag.
2. **A `main` está verde.** A ponta tem a tag `verde/*`, que o workflow `Commit verde` põe quando a Noturna e os testes da `main` passaram (`docs/adr/0017-o-que-vai-para-a-loja-sai-de-um-commit-verde.md`). Sem a tag, nada vai: a ponta ainda estava testando, ou falhou.
3. **Não há versão em revisão na loja.** O workflow não envia por cima de uma versão submetida em revisão (`PENDING_REVIEW`) nem aprovada e esperando a publicação (`STAGED`): só registra, e o próximo Commit verde ou o cron das 08:30 tenta de novo. Os dois gatilhos dividem a mesma fila (`concurrency: publicar-na-loja`, sem cancelar o envio em andamento), então nunca enviam ao mesmo tempo. Um rascunho da ficha da loja (textos, imagens) não é submissão e não segura o envio.

Quando publica:

- A versão nova é a maior entre a do `manifest.json`, a da última tag, a publicada na loja e a da última submissão, com o último número somado de 1. Ninguém edita o `manifest.json` nem faz commit: a versão entra só no zip (`node scripts/empacotar-extensao.mjs --versao X.Y.Z`), montado como sempre, do commit verde e sem a `key`.
- Sobe o zip (upload), pede a publicação (publish) e, só se a loja aceitou, cria a tag `extensao/vX.Y.Z` e a release no GitHub, com o zip anexado.
- Se a loja recusa a publicação com `INVALID_ITEM_METADATA`, o pacote subiu, mas a ficha do item no painel do desenvolvedor tem uma pendência (aba Listagem da loja, Práticas de privacidade ou Distribuição). A API não diz qual: o painel lista o que falta em "Por que não posso enviar?", ao lado do botão de enviar para revisão. O erro no log traz o corpo inteiro da resposta da loja.
- Se o envio ou a publicação falham, o workflow termina vermelho e não cria tag; no próximo Commit verde ou no cron seguinte tenta a mesma versão de novo. Se a loja aceitou a publicação e só a tag ou a release falhou, a versão fica em revisão na loja e o workflow não envia outra até ela sair da revisão; crie a tag `extensao/vX.Y.Z` na mão, no commit enviado, antes disso.

## Como a rodada termina

A primeira palavra da linha do resumo diz o caso:

| Linha | Cor | Quando |
|---|---|---|
| `Publicado` | verde | A versão foi enviada à loja. |
| `Nada a publicar` | verde | A `main` não mudou desde a última versão enviada. |
| `Esperando a loja` | verde | Há versão em revisão, ou aprovada e esperando a publicação. Vale mesmo com a `main` sem verde: a loja não receberia outra. |
| `Esperando os testes` | verde | A `main` não está verde, e a mudança mais antiga da extensão ainda não enviada tem até 6 horas (ou nada do que mudou entra no pacote). |
| `Travou` | **vermelho** | A `main` não está verde, e a mudança mais antiga da extensão ainda não enviada passou de 6 horas. A linha diz a causa: o check vermelho, o que não apareceu, o que ainda roda, ou a tag `verde/*` que falta com tudo passado. |

O prazo é `PRAZO_DOS_TESTES_EM_HORAS`, em `scripts/ci/loja-decisao.js`. Ele conta da mudança mais antiga, não da ponta: um merge novo não zera a espera. Um erro no envio também termina vermelho, com a mensagem do erro no log. O alarme de 24 horas de `publicacao-em-dia.yml` continua valendo para todos os destinos.

## Só decidir

Com a entrada `so_decidir` do workflow (Run workflow › marcar "Só decidir"), ou com `CWS_SO_DECIDIR=1` no script, ele lê de verdade o estado da loja, calcula a decisão e a versão e escreve no resumo da execução o que faria, sem upload, publish, tag nem release. A linha diz qual commit foi avaliado. Numa PR de mesmo repositório que mexe no workflow ou nos scripts dele, o workflow roda sozinho nesse modo, num job só de leitura (`contents: read`), e avalia a ponta de `origin/main` (o SHA, as tags `verde/*` e a última `extensao/v*` que ela alcança), não o merge commit da PR: a decisão é a que a `main` teria agora. Este modo conta que travou, mas não fica vermelho por isso. Fora da PR, avalia o commit do checkout; o modo só decidir é o único que roda fora da `main`.

## Segredos do repositório

Settings › Secrets and variables › Actions. O workflow falha logo no começo, dizendo quais faltam, se algum não existir. Os nomes:

| Segredo | O que é |
|---|---|
| `CWS_EXTENSION_ID` | O ID do item na loja (32 letras). |
| `CWS_PUBLISHER_ID` | O ID do editor (publisher) dono do item; a API atual da loja o pede na URL. |
| `CWS_CLIENT_ID` | O ID do cliente OAuth. |
| `CWS_CLIENT_SECRET` | O segredo do cliente OAuth. |
| `CWS_REFRESH_TOKEN` | O token que deixa o workflow pedir acesso em nome da conta que publica. |

## Como obtê-los

1. **IDs da loja.** No [painel do desenvolvedor](https://chrome.google.com/webstore/devconsole), abra o item: o ID está na URL e na página do item (`CWS_EXTENSION_ID`). O ID do editor está em Conta (`CWS_PUBLISHER_ID`).
2. **Ativar a API.** No [Google Cloud](https://console.cloud.google.com), crie ou escolha um projeto e, em APIs e serviços › Biblioteca, ative a **Chrome Web Store API**.
3. **Tela de consentimento.** Em APIs e serviços › Tela de consentimento OAuth, configure o app como externo, adicione como usuário de teste a conta que publica na loja e **passe o app para "Em produção"**: em "Teste" o refresh token expira em 7 dias.
4. **Cliente OAuth.** Em Credenciais › Criar credenciais › ID do cliente OAuth, tipo **App para computador**. Copie o ID e o segredo (`CWS_CLIENT_ID`, `CWS_CLIENT_SECRET`).
5. **Refresh token.** Entre, com a conta que publica, no endereço abaixo (troque `CLIENT_ID`):

   ```
   https://accounts.google.com/o/oauth2/v2/auth?response_type=code&scope=https://www.googleapis.com/auth/chromewebstore&redirect_uri=http://localhost&access_type=offline&prompt=consent&client_id=CLIENT_ID
   ```

   O navegador termina numa página que não abre, em `http://localhost/?code=...`: copie o valor de `code` da barra de endereço e troque-o pelo token (troque `CODE`, `CLIENT_ID` e `CLIENT_SECRET`):

   ```
   curl -s https://oauth2.googleapis.com/token -d code=CODE -d client_id=CLIENT_ID -d client_secret=CLIENT_SECRET -d redirect_uri=http://localhost -d grant_type=authorization_code
   ```

   O campo `refresh_token` da resposta é o `CWS_REFRESH_TOKEN`. O `code` vale poucos minutos e uma vez só.
6. **Guardar.** `gh secret set CWS_EXTENSION_ID` (e os outros quatro), colando o valor quando o comando pedir. Não ponha nenhum deles em arquivo do repositório.
7. **Conferir.** Rode o workflow na mão com "Só decidir" marcado: o resumo diz o que ele faria, sem enviar nada. Sem marcar, e com a `main` verde e mudada, essa execução já publica.

Depois de cada execução deste workflow (e dos do AnkiWeb e do servidor de relatos), o check `Publicação em dia` roda de novo: abre, atualiza ou fecha a issue `Publicação atrasada` (`docs/publicacao.md`).
