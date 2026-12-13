# O Worker do relato

O intermediário entre a caixinha "Reportar bug" da extensão (#971) e o GitHub (spec #970, issue #973). Recebe `POST /relatos`, valida, aplica os limites e abre **duas issues ligadas**: uma pública em `REPO_PUBLICO` (só a lista fechada de campos técnicos e a descrição já filtrada) e uma privada em `REPO_PRIVADO` (captura da tela, anexos, endereço, legenda, tempo do vídeo, Frase, mensagens de erro). Endereço do Worker: `relato.perpetualminer.com`.

**Este diretório tem o código e os testes.** A publicação é automática (seção abaixo); os segredos do Worker e do repositório são do dono.

## O contrato

`../contrato/` é compartilhado com a extensão (#971): `exemplos.json` (um pedido e uma resposta de cada tipo), `exemplos-do-privado.json` (um pedido com a parte privada inteira e três imagens) e `exemplos-do-filtro.json` (entradas e saídas do filtro do texto livre, as mesmas de `lib/relato-filtro.js`). Os testes do Worker leem esses arquivos. A forma aceita está em `src/esquema.mjs`: tudo o que não está lá é jogado fora, nunca copiado.

| Resposta | Status | Quando |
|---|---|---|
| `criado` | 201 | As duas issues foram abertas. Se a pública falhou antes, a nova tentativa abre só a pública que faltou e liga à privada que já existe. |
| `repetido` | 200 | Já havia um relato igual nas últimas 24 h: vira comentário nas duas issues, "Mais uma pessoa viu isto (N pessoas no total)" ou, se é a mesma instalação, "A mesma pessoa reportou de novo (N vezes)". Sem descrição e sem código da Voz, uma instalação que já relatou naquela issue só repete no mesmo minuto do relógio dela (`publico.hora`: o clique repetido); em outro minuto abre issue nova. A issue nova fica numa chave própria dessa instalação, sem tocar o registro da issue antiga: as outras pessoas com o mesmo erro seguem na issue antiga, com a conta de pessoas intacta. Sem erro capturado também, o relato só se junta a relatos da mesma instalação. |
| `emRevisao` | 202 | O filtro tirou algo da descrição: só a issue privada existe, com `revisar-antes-de-publicar`. |
| `formato` | 400 | Corpo que não é JSON, grande demais, ou fora do esquema. Não gasta o limite. |
| `limite` | 429 | Um relato que abre issue nova (ou completa a pública que faltou) passou de 5 por hora ou 20 por dia por instalação, 10 por hora por rede ou 20 por hora no total. Um relato que só soma numa issue que já existe (o `repetido`, ou o que fica em revisão) não gasta nenhum desses: tem tetos próprios, de 20 por hora por instalação, 20 por hora por rede e 30 por hora no total (cada repetição custa dois comentários e até quatro gravações de imagem no GitHub, e nenhuma issue). Vale o teto do tipo do relato; `tentarDepoisDe` em segundos (e `Retry-After`) é sempre o do teto que estourou. |
| `indisponivel` | 503 | O GitHub não respondeu ou recusou. |

Anexos: até 3 imagens PNG, JPEG ou WebP de até 5 MB cada, mais a captura (JPEG, até 2 MB); vão só ao repositório privado, em `relatos/AAAA-MM/<id>/`.

## Segredos e variáveis

Segredos (`wrangler secret put <nome>`; nada disso está no código):

| Nome | O que é |
|---|---|
| `GITHUB_APP_ID` | O App ID do GitHub App. |
| `GITHUB_APP_CHAVE_PRIVADA` | A chave privada do App (PEM, PKCS#1 ou PKCS#8; `\n` literais são aceitos). |
| `GITHUB_APP_INSTALACAO_ID` | O ID da instalação do App nos dois repositórios. |
| `SEGREDO_DO_IP` | Uma sequência aleatória longa (por exemplo, `openssl rand -hex 32`): a chave do HMAC-SHA-256 que resume o IP. Sem ela o Worker responde 500 e não toca o GitHub. |

Variáveis em `wrangler.toml`: `REPO_PUBLICO`, `REPO_PRIVADO`, `MODELO_DE_TITULO`. Bindings: `AI` (o título) e `ESTADO` (o Durable Object `EstadoDoRelato`, que guarda só contadores e as impressões dos relatos, e um alarme apaga cada um no fim do seu prazo, 1 hora ou 24 horas, mesmo sem outro relato; o IP entra só como um HMAC-SHA-256 com `SEGREDO_DO_IP` na chave do contador (sem o segredo não se volta ao IP) e nunca em issue nenhuma). O App precisa de "Issues: write" nos dois repositórios e "Contents: write" no privado.

## Publicação

O workflow **Publicar o servidor de relatos** (`.github/workflows/publicar-o-relato.yml`) roda a cada push na `main` que toca `relato/worker/**` (e sob demanda): roda `node scripts/testar.mjs relato`, instala o wrangler fixado por `package.json` e `package-lock.json` (`npm ci`, sem os segredos no ambiente), faz `wrangler deploy` com `--var COMMIT:<sha do push>` e espera `GET /versao` do Worker dizer esse commit. O job declara `environment: publicacao`: os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` ficam nesse Environment (Settings › Environments, com "Deployment branches: main"), não nos segredos do repositório. Sem eles o workflow falha dizendo o que criar:

- `CLOUDFLARE_API_TOKEN`: em <https://dash.cloudflare.com/profile/api-tokens> › Create Token › Create Custom Token, com **Account › Workers Scripts › Edit**, **Account › Account Settings › Read**, **Zone › Workers Routes › Edit**, **Zone › DNS › Edit** e **Zone › Zone › Read**; Account Resources: a conta do Worker; Zone Resources: só `perpetualminer.com`.
- `CLOUDFLARE_ACCOUNT_ID`: o Account ID da conta, na página inicial dela no painel.

O deploy não mexe nos segredos do Worker da tabela acima (`wrangler secret put`, uma vez). `GET /versao` responde `{"commit": "<sha>"}` (ou `null` se o Worker não foi publicado por este workflow); é com ele que o check diário **Publicação em dia** (`scripts/ci/publicacao-em-dia.js`) sabe se o código da `main` já está no ar.

## Os arquivos

| Arquivo | O que faz |
|---|---|
| `src/index.mjs` | A entrada do Worker. |
| `src/versao.mjs` | O `GET /versao`, com o commit que o deploy gravou. |
| `src/atender.mjs` | A rota, a leitura do corpo, os limites e a tradução dos erros em respostas. |
| `src/validar.mjs`, `src/esquema.mjs` | O validador e o esquema fechado do relato. |
| `src/filtro.mjs` | O filtro do texto livre, repetido aqui porque a extensão pode estar adulterada. |
| `src/relatar.mjs` | O fluxo: repetido, revisão ou as duas issues. |
| `src/corpos.mjs`, `src/titulo.mjs`, `src/impressao.mjs` | Os textos das issues (descrição citada, sem `@`), o título (IA com o primeiro trecho da descrição como queda) e a impressão que reconhece o repetido (as pessoas são contadas por um resumo SHA-256 da instalação, nunca pelo id). |
| `src/github.mjs`, `src/issues.mjs` | O App do GitHub (JWT, token da instalação) e as chamadas de issues e arquivos. |
| `src/limites.mjs`, `src/estado.mjs`, `src/montar.mjs` | Os limites, o armazenamento e a montagem das dependências. |

## Testes

`node scripts/testar.mjs relato` (ou `node --test relato/worker/test/test_*.mjs`). Nenhum chama o GitHub, o Cloudflare ou uma IA de verdade: o `fetch` e a IA são trocados por falsos (`test/falsos.mjs`).
