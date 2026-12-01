# Medir o uso da extensão: contadores próprios ou produto pronto?

Pesquisa da pergunta Q13 do mapa "Reportar bug sem fricção" (#954). A resposta do dono na #960: cerca de 10 contadores anônimos por dia, com aceite, pelo mesmo Worker do relato, mas em dúvida contra um produto pronto (de preferência auto-hospedado). Só pesquisa: nada foi instalado nem ligado. Hoje: 2026-12-01. A pesquisa irmã sobre erros (PR #964) já descartou PostHog e Plausible para erros; aqui a pergunta é só **uso**.

## Resposta curta

**Fique com contadores próprios no Worker.** Custo: zero. Não pede nada na VPS. Com um grupo pequeno de pessoas, o uso fica na casa de 1% do limite grátis. Nenhum produto pronto dá algo que 10 contadores precisem, e todos trazem servidor para cuidar, ou um limite grátis que 10 contadores por dia gastam depressa.

## Quanto uso cabe no plano grátis do Cloudflare

Conta: cada instalação manda **um** POST por dia, com os 10 contadores juntos (não 10 pedidos).

| Peça do Cloudflare | Limite grátis (página oficial) | Instalações por dia que cabem |
|---|---|---|
| Worker (pedidos) | 100.000 por dia; 10 ms de CPU por pedido | até 100.000 (a doc diz que um Worker médio usa cerca de 2 ms de CPU) |
| **D1** (banco SQL) | 100.000 linhas escritas por dia, 5 milhões lidas, 5 GB | até 100.000 com **uma linha por envio** (10 colunas); 10.000 se cada contador for uma linha |
| Workers Analytics Engine | 100.000 pontos escritos e 10.000 consultas por dia; guarda **3 meses**; "no momento não cobra" e a página avisa que vai cobrar | até 100.000, mas o prazo de 3 meses e a cobrança futura pesam |
| KV | 1.000 escritas por dia | **não serve**: só 1.000 envios por dia, e somar contador em KV perde contagem quando dois pedidos chegam juntos |

Escolha: **D1, uma linha por envio.** O banco guarda sem prazo, as perguntas viram `SELECT` e o Worker não precisa guardar IP (o Cloudflare entrega o IP no cabeçalho `CF-Connecting-IP`; o Worker simplesmente não o lê). Passou do grátis, o plano pago do Workers é US$ 5 por mês (preço que lembro; **não conferi** hoje).

## Comparação

"Cabe na VPS" usa a folga de cerca de 5 GB de RAM livres citada na pesquisa irmã (**não provei** que é a VPS do produto). Todas as opções funcionam em extensão MV3 se a extensão só fizer um `fetch` POST do service worker (sem colar o script de rastreio da ferramenta, que seria código remoto); a coluna fala só de onde a ferramenta complica.

| Opção | Dinheiro | VPS (RAM / CPU) | MV3 sem código remoto | Padrão de dados; dá para anonimizar? | Esforço de manter |
|---|---|---|---|---|---|
| **Contadores no Worker (D1)** | US$ 0 nos limites acima | nada | sim: é um POST seu | só o que você mandar; o IP chega no cabeçalho mas você não grava. **Anonimato total**, porque você define o formato | menor: uma tabela, uma rota, uma consulta. Sem servidor, sem atualização de terceiro |
| **PostHog Cloud** | grátis até 1 milhão de eventos/mês | nada | só o pacote `no-external` (cerca de 134 KB comprimido, medido na pesquisa irmã) ou um POST à API | autocaptura e cookie/identificador no SDK; há opção para descartar IP; não conferi o padrão do IP | médio: painel enorme para 10 números; dado de usuário fora, nos EUA ou UE |
| **PostHog auto-hospedado** | US$ 0 + VPS | a doc pede **4 vCPU, 16 GB de RAM**, 30 GB de disco: **não cabe** (é a VPS inteira); sem suporte, sem versões | igual ao anterior | igual | o maior |
| **Umami** (Node + PostgreSQL, MIT) | nuvem grátis até 100 mil eventos/mês (depois US$ 20 por 1 milhão); auto-hospedado US$ 0 + VPS | a doc **não diz** a RAM; é Node + PostgreSQL (existe imagem Docker com os dois); **provavelmente cabe**, não medi | sim, por `POST /api/send`; exige um `User-Agent` válido | a doc da API não fala de cookie; o `User-Agent` é obrigatório e o IP chega no pedido; não conferi como a sessão é calculada nem se dá para desligar | médio: PostgreSQL para fazer backup e atualizar, domínio com HTTPS |
| **Plausible Community** (AGPL) | auto-hospedado US$ 0 + VPS; a nuvem **não tem plano grátis** (US$ 9 por mês, teste de 30 dias) | ClickHouse + PostgreSQL: o README recomenda **2 GB de RAM** e CPU com SSE 4.2: cabe, mas gasta cerca de 40% da folga | por `POST /api/event`; manda `User-Agent` e `X-Forwarded-For` | o `User-Agent` e o IP entram no cálculo de visitantes únicos; feita para páginas, não para app | alto: dois bancos para atualizar e fazer backup |
| **Matomo** (PHP + MySQL) | nuvem a partir de US$ 29 por mês (**não conferi** o limite da faixa); auto-hospedado US$ 0 + VPS | a doc recomenda no mínimo **2 CPU, 2 GB de RAM, 50 GB de disco** até 100 mil pageviews/mês; cabe, com a mesma conta do Plausible | por HTTP (GET ou POST em `matomo.php`); o cookie só vem do script de rastreio, que você não usaria | tem o ajuste de **mascarar ou anonimizar o IP**; mais campos do que 10 contadores pedem | alto: PHP e MySQL para atualizar e fazer backup |
| **Aptabase** (AGPL, feito para apps) | nuvem grátis até **20 mil eventos/mês**, depois US$ 10; auto-hospedado US$ 0 + VPS | 3 contêineres: PostgreSQL + ClickHouse + app; a doc **não diz** a RAM; ClickHouse pesa | **não tem SDK para extensão** (só Web, Electron, Tauri e apps); dá para fazer o seu: `POST /api/v0/events` com o `App-Key`, lote de até 25 | **desenhado para anonimizar**: não coleta id de aparelho; o servidor faz um identificador diário com hash de IP + `User-Agent` e um sal aleatório | médio-alto: a própria doc do auto-hospedado já pede trocar a imagem do ClickHouse por causa de uma falha grave (CVE) |
| **GoatCounter** (outro, minúsculo) | nuvem grátis, mantida por doação; auto-hospedado US$ 0 | não conferi; é um programa só, em Go | feito para páginas; a API de contagem existe, mas **não testei** extensão | guarda site + IP + `User-Agent` só na memória por até 8 horas | baixo, mas serve mal para "10 contadores" |

Cuidado com a conta de eventos nas nuvens: se cada contador virar **um evento**, 10 contadores por dia são 300 eventos por instalação por mês. O grátis do Aptabase (20 mil) acaba com cerca de **66 instalações**, o do Umami (100 mil) com cerca de **330**, o do PostHog (1 milhão) com cerca de **3.300**. Mandando **um evento por dia com os 10 contadores como propriedades**, cada limite rende dez vezes mais.

## O que a Chrome Web Store exige (igual para todas as opções)

Fontes: [políticas](https://developer.chrome.com/docs/webstore/program-policies/policies), [FAQ de dados do usuário](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use).

- **Aviso em destaque e aceite explícito, dentro da interface**, antes de coletar: o aceite tem de ser uma ação clara da pessoa (FAQ, pergunta 10). O aceite que o dono já escolheu cumpre isso.
- **Política de privacidade e campo de práticas da loja** dizendo o que sai e para quem. Segundo a pesquisa irmã, hoje a política não fala de relato nem de erro.
- **Só o necessário ao propósito único**, incluindo usos "operacionais", como "medir o desempenho e a confiabilidade". Medir **uso** para decidir o que construir não está escrito ali com essas palavras; é o aceite, e não a exceção operacional, que cobre. Vale dizer isso na política.
- **Uma ferramenta de terceiros conta como compartilhamento** e entra no texto, no `host_permissions` e em `docs/loja/permissoes.md`. O Worker próprio também entra em `host_permissions` (a pesquisa do relato já prevê isso), mas **não há terceiro** para nomear.
- **Atividade de navegação** (URL, páginas) é proibida salvo recurso descrito: por isso nenhum contador leva URL, domínio, título ou texto.

## Recomendação

1. **Contadores próprios, D1, um POST por dia com os contadores juntos.** Zero dinheiro, zero VPS, o dado fica na conta do dono, e o formato é só o que o aceite promete. O Worker do relato já existirá, então o custo marginal é uma rota e uma tabela.
2. **Contador não leva identificador de instalação** se o dono aceitar contar só "envios por dia" em vez de "instalações ativas". Se quiser contar instalações, um id aleatório local, ou o painel de desenvolvedor da loja (que já mostra instalações e desinstalações).
3. **Não instalar nada na VPS para isso.** Entre os prontos, só o Umami e o Aptabase parecem leves o bastante, e ambos pedem banco, domínio, backup e atualização para responder dez números.

## O que mudaria a resposta

- **Se o dono quiser análise livre** (funis, coortes, "quem fez X antes de Y") e não só dez contadores fixos, o Umami (melhor custo de VPS) ou o PostHog Cloud (nada na VPS, 1 milhão de eventos grátis) passam a valer. O PostHog auto-hospedado não cabe.
- **Se o Worker deixar de existir** ou o grupo passar de uns 100 mil envios por dia, o plano pago do Workers ou uma nuvem passa a ser a conta a fazer.
- **Se o dono quiser recusar qualquer dado em servidor de terceiro nos EUA**, o Worker próprio já cumpre; Umami e Aptabase auto-hospedados também.
- **Se a loja recusar "medir uso" sem a exceção operacional**, nada muda no custo, só o texto do aviso.

## O que ficou sem conferir

RAM do Umami e do Aptabase; padrão de IP e cookie do PostHog e do Umami; limite da faixa de US$ 29 do Matomo; preço do plano pago do Workers hoje; GoatCounter com extensão. Nada foi instalado nem rodado.

## Fontes

- Cloudflare: [limites do Workers](https://developers.cloudflare.com/workers/platform/limits/), [preços do Workers, KV e D1](https://developers.cloudflare.com/workers/platform/pricing/), [preço do Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/pricing/), [limites e retenção do Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/limits/), [cabeçalhos HTTP](https://developers.cloudflare.com/fundamentals/reference/http-headers/).
- PostHog: [preços](https://posthog.com/pricing), [auto-hospedagem](https://posthog.com/docs/self-host), [privacidade e IP](https://posthog.com/docs/privacy/data-collection).
- Umami: [instalação](https://umami.is/docs/install), [preços](https://umami.is/pricing), [enviar eventos](https://umami.is/docs/api/sending-stats).
- Plausible: [auto-hospedagem](https://plausible.io/docs/self-hosting) e [README da Community Edition](https://github.com/plausible/community-edition), [API de eventos](https://plausible.io/docs/events-api), [preços](https://plausible.io/#pricing).
- Matomo: [requisitos e tamanho do servidor](https://matomo.org/faq/on-premise/matomo-requirements/), [API de rastreio](https://developer.matomo.org/api-reference/tracking-api), [privacidade](https://matomo.org/faq/general/configure-privacy-settings-in-matomo/), [preços](https://matomo.org/pricing/).
- Aptabase: [preços](https://aptabase.com/pricing), [README](https://github.com/aptabase/aptabase), [auto-hospedagem](https://github.com/aptabase/self-hosting), [como fazer o seu SDK](https://github.com/aptabase/aptabase/wiki/How-to-build-your-own-SDK), [privacidade](https://aptabase.com/legal/privacy).
- GoatCounter: [início](https://www.goatcounter.com/) e [privacidade](https://www.goatcounter.com/help/privacy).
- No repo: a pesquisa `erros-e-telemetria-da-extensao.md` (PR #964) e `docs/loja/permissoes.md`.
