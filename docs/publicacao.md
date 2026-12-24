# O que o lead recebe, como chega até ele e quem vigia

Inventário de tudo o que chega a quem usa o PerpetualMiner (o lead), com o caminho de cada coisa até lá. A coluna **O check cobre?** diz se o check **Publicação em dia** (`.github/workflows/publicacao-em-dia.yml`, `scripts/ci/publicacao-em-dia.js`) compara o que a `main` tem com o que está no ar e abre a issue `Publicação atrasada` quando algo espera mais de 24 horas. Lê-se "não deu para conferir" (o check fica vermelho) sempre que o check não consegue ler o que está no ar: nunca "em dia".

Regra de manutenção: coisa nova que a `main` publica sozinha entra nesta tabela **e** no check, na mesma PR. A coisa que só se publica à mão entra aqui como manual, com a razão.

| O que o lead recebe ou usa | Como publica | Gatilho | Automático? | O check cobre? |
|---|---|---|---|---|
| **Extensão** na Chrome Web Store (`ohpoogiccjmdgilgegholdidgfhjkadf`) | `.github/workflows/publicar-na-loja.yml` → `scripts/ci/publicar-na-loja.js`: zip do commit verde, upload e publish pela API da loja | Commit verde da `main` (`workflow_run`) e cron das 08:30 UTC; nunca reenvia com versão em revisão (`PENDING_REVIEW`) ou aprovada esperando (`STAGED`), e o cron seguinte tenta de novo (`docs/loja/publicacao.md`) | Sim | **Sim**: item "Extensão na Chrome Web Store" (última versão enviada vs. arquivos que entram no pacote) |
| **Releases do GitHub** `extensao/vX.Y.Z`, com o zip anexado | O mesmo passo da loja: tag e release só nascem depois de a loja aceitar a publicação | O mesmo da loja | Sim | **Sim**, pelo item da loja (a tag é o marcador de "última versão enviada") |
| **Arquivo de instalação** `conexao/perpetualminer.ankiaddon`, que vai dentro do zip da extensão | `scripts/empurrar-a-versao.js` põe na `main`, depois do merge, o commit "Conexão X.Y.Z: versão dada no merge" com o arquivo refeito (`scripts/ci/pr-de-versao.js` confere esse commit na PR) | Merge de PR que muda o complemento | Sim | **Sim**: o arquivo é parte do pacote da extensão (item da loja) e a versão da Conexão é a do item do AnkiWeb |
| **Conexão com o Anki** no AnkiWeb (complemento 1108882947) | `.github/workflows/publicar-no-ankiweb.yml`: empacota e envia pelo Playwright (`docs/ankiweb/LEIA-ME.md`) | Commit verde da `main` e cron das 07:30 UTC; também reenvia com a mesma versão quando só o texto da página difere do repositório | Sim | **Sim**: item "Conexão com o Anki no AnkiWeb" (versão da `main` vs. a que o AnkiWeb serve, e o texto da página pública vs. `docs/ankiweb/`) |
| **Servidor de relatos** (Cloudflare Worker, `relato.perpetualminer.com`) | `.github/workflows/publicar-o-relato.yml`: `wrangler deploy` (`relato/worker/LEIA-ME.md`) | Push na `main` que mude `relato/worker/**` | Sim | **Sim**: item "Servidor de relatos" (lê `GET /versao`) |
| **Landing** `perpetualminer.com`: `/`, `/sobre/`, `/site/`, `/veio/` | VPS do projeto: cron da VPS roda `scripts/site/publicar-a-landing.sh` (rsync para `/var/www/perpetualminer.com`, atrás do proxy da Cloudflare) | Cron da VPS, a cada 10 minutos (seção abaixo) | Sim, depois de o dono instalar o cron | **Sim**: item "Landing perpetualminer.com" (lê `https://perpetualminer.com/versao.json`; sem o arquivo, "não deu para conferir") |
| **Política de privacidade** `perpetualminer.com/privacidade/` e `/privacy/` | O mesmo script, a partir do repositório `perpetualminer-site` (privado) | O mesmo cron | Sim | **Em parte**: o `versao.json` registra o commit do `perpetualminer-site` que foi ao ar, mas o check não o compara com o `main` daquele repositório (o `GITHUB_TOKEN` daqui não lê o outro repositório) |
| **Regras do Firestore** (`docs/seguranca/firestore.rules`) | `.github/workflows/publicar-as-regras-do-firestore.yml` → `scripts/ci/regras-do-firestore.js`: roda os testes das regras no emulador e só então cria o ruleset e aponta o release `cloud.firestore` (REST do Firebase Rules, com a conta `FIREBASE_SERVICE_ACCOUNT` do Environment `publicacao`) | Push na `main` que mude o arquivo de regras, o script ou o workflow; `workflow_dispatch` | Sim | **Sim**: item "Regras do Firestore" (o job "Ler as regras no ar" do check lê o release e compara a impressão do texto com a do arquivo da `main`; se não leu, "não deu para conferir") |
| **Ficha da Chrome Web Store** (descrição, imagens, justificativas de permissão, política de privacidade) | `scripts/ficha-da-loja/sincronizar.js`, um comando rodado na VPS (`docs/loja/ficha-automatica.md`): se a ficha do repositório é a da última sincronização, termina sem abrir o navegador; se mudou, abre uma vez o painel do desenvolvedor num navegador com perfil persistente já logado, compara cada campo com o repositório (`docs/loja/descricao.txt`, `docs/loja/ficha.json`, `docs/loja/permissoes.md`, `docs/loja/*.png`), preenche só o que difere, salva e envia para revisão, sem nova tentativa automática; o ensaio (`--ensaio`) para antes de salvar. A API da loja não escreve nem lê a ficha: a v2 (`chromewebstore.googleapis.com/v2`, a que `scripts/ci/loja-api.js` usa) só tem `media.upload`, `fetchStatus`, `publish`, `cancelSubmission`, `setPublishedDeployPercentage`, `rollback`, `queryMetrics`, `getRatingSummary` e `fetchReviews`, e a v1.1 só `get`, `insert`, `update` (o pacote) e `publish`; nenhuma tem campo de descrição, imagens ou privacidade (conferido nos documentos de descoberta das duas, em 2026-12-13). Não roda no GitHub, porque o login do Google num runner é bloqueado | Sob demanda: quem publica roda o comando quando os arquivos da ficha mudaram | **Não**: por decisão do dono (24/12/2026) o robô só entra no painel quando uma mudança nossa pede alteração na ficha, e nada o chama sozinho. Precisa antes do login único no perfil, e nunca rodou no painel real. Ficam à mão as práticas de privacidade (tipos de dado), a categoria e o resumo, que a loja lê do pacote | **Sim**: item "Ficha da Chrome Web Store", que lê a página pública `chromewebstore.google.com/detail/<id>` (descrição, resumo, endereço da política, número de imagens) e compara com o repositório; quando difere, diz o comando a rodar, e se não leu, "não deu para conferir". Não vê as justificativas de permissão nem a finalidade única |
| **Ficha do AnkiWeb** (título, descrição, página de suporte, tags, licença) | O mesmo workflow do AnkiWeb: escreve sempre, no formulário de upload, o texto de `docs/ankiweb/pagina.html` e `docs/ankiweb/campos.json` (o do repositório vence o que estiver na página) | O mesmo; a leitura de comparação é a página pública (`/svc/shared/item-info`, sem login, sem cache) | Sim | **Sim**: o mesmo item do AnkiWeb; texto diferente do repositório conta atrasado desde o último commit que mudou o texto, e página que não deu para ler é "não deu para conferir". A página não tem campo de fotos: só estes cinco campos |
| **Preview** (`perpetualminer-preview` na Vercel, de `preview/`) | Integração da Vercel com o GitHub; `preview/ignorar-build.sh` pula o build quando nada do que o preview mostra mudou | Push na `main` e nas branches `vitrine/*` | Sim | Não: é a vitrine interna para olhar mudança visual, o lead não a usa, e como a Vercel pula builds de propósito, "commit da `main` vs. deployment" daria alarme falso |

## URLs que a extensão chama

| URL | De quem é | Quem publica |
|---|---|---|
| `https://relato.perpetualminer.com` | Servidor de relatos do projeto | Linha "Servidor de relatos" acima |
| `https://firestore.googleapis.com`, `https://identitytoolkit.googleapis.com`, `https://securetoken.googleapis.com`, `https://accounts.google.com`, `https://www.googleapis.com` | Firebase e login do Google (serviços do Google; só as regras do Firestore são nossas) | Regras do Firestore (linha acima) |
| `https://generativelanguage.googleapis.com` | Gemini, com a chave do próprio lead | Ninguém: serviço do Google |
| `https://github.com/...` | Links para as issues e releases do repositório | Ninguém: o GitHub |

## A Landing

`scripts/site/arvore-da-landing.txt` é a lista, uma linha por arquivo (`main` ou `site`, caminho no repositório, caminho no site), do que vai para `perpetualminer.com`. O script:

```
scripts/site/publicar-a-landing.sh <clone da main> <destino> [<clone do perpetualminer-site>]
```

- monta a árvore só com as linhas da lista e a copia com `rsync` para `<destino>` (uma pasta, ou `usuario@maquina:pasta`);
- **não apaga nada** do destino: um arquivo que saiu da lista, ou que nunca foi da lista, fica onde está;
- só copia o que mudou (compara o conteúdo): rodar de novo sem commit novo não mexe em nada, nem no `Last-Modified`;
- grava `versao.json` **por último**, `{"commit": "<main>", "site": "<perpetualminer-site ou null>"}`; o check só confia nele quando a árvore inteira já foi;
- recusa clone com mudança não commitada, e arquivo da lista que não está no commit, antes de escrever qualquer coisa;
- sem o clone do `perpetualminer-site`, publica só o que vem da `main` e deixa a política como está.

De onde cada arquivo do ar vem (conferido byte a byte em 13/12): `sobre/index.html` = `preview/site/sobre.html`; `site/site.css` = `preview/site/site.css`; `veio/tokens.css`, `veio/fontes/*.woff2` e `veio/icones/icone.svg` e `icone-claro.svg` = os de `veio/`; `privacidade/` e `privacy/` = `privacidade/index.html` do `perpetualminer-site`; `index.html` era feito à mão (uma página que manda para `/sobre/`) e agora é `scripts/site/index.html`, idêntico ao que estava no ar.

O check conta como "atrasado" qualquer commit da `main` que mude um arquivo `main` da lista, a própria lista ou o script, e que o `versao.json` do ar ainda não tenha. Arquivo novo que uma página passe a pedir precisa entrar na lista: `scripts/ci/test_publicar_a_landing.js` confere que tudo o que `sobre.html` e `veio/tokens.css` pedem está lá.

### O cron da VPS

Depois do merge, o dono instala na VPS (usuário que escreve em `/var/www/perpetualminer.com`), com um clone da `main` e outro do `perpetualminer-site` só para leitura (por exemplo, com uma deploy key só de leitura; esse acesso mora na VPS, não neste repositório):

```
*/10 * * * * flock -n /tmp/landing.lock sh -c 'git -C /srv/pm/main fetch -q origin main && git -C /srv/pm/main reset -q --hard origin/main && git -C /srv/pm/site pull -q --ff-only && /srv/pm/main/scripts/site/publicar-a-landing.sh /srv/pm/main /var/www/perpetualminer.com /srv/pm/site' >> /var/log/landing.log 2>&1
```

Se a VPS cair ou o cron parar, o `versao.json` do ar fica no último commit publicado: o check abre a issue 24 horas depois do primeiro commit da `main` que mudou a landing, e diz isso. Para refazer à mão, rode o comando entre aspas na VPS.
