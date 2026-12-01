# Rastreio de erros e telemetria para fechar o ciclo erro → issue → agente

Pesquisa do ticket "Rastreio de erros e telemetria para fechar o ciclo erro → issue → agente", do mapa "Reportar bug sem fricção" (#954). Só pesquisa: nada foi instalado nem ligado, e nenhum serviço recebeu dado nenhum.

O pedido do dono tem duas partes: **autocorreção** (o erro chega sozinho, vira issue, um agente reproduz e conserta) e **construir com dados de uso** para decidir o que fazer. O botão de reportar bug é o primeiro passo das duas.

## Resposta curta

1. **Comece sem nenhuma ferramenta de terceiros.** O botão de reportar já leva um pequeno anel dos últimos erros que a própria extensão guarda (código curto, arquivo e linha do pacote; nada de mensagem livre). Custo: zero de peso, zero de serviço, nenhuma pergunta nova para a loja além do que o botão já exige. Cobre o caso em que a pessoa **avisa**.
2. **Para o erro chegar sozinho, o mínimo é o GlitchTip auto-hospedado**, falando o protocolo do Sentry: licença MIT, roda com 256 a 512 MB de RAM, o plano hospedado grátis tem 1.000 eventos por mês, e o SDK do Sentry (cerca de 25 KB comprimido) funciona com ele. **Só entra se o dono ligar a coleta automática com consentimento próprio** (pergunta na página de perguntas); sem isso, o item 1 basta.
3. **Telemetria de produto: não adotar PostHog nem Plausible agora.** O pacote do PostHog sem código remoto tem cerca de 134 KB comprimido (449 KB sem comprimir), e a captura automática de cliques, se rodasse num script de conteúdo (que roda em todos os sites), leria páginas e textos que o dono pediu para nunca saírem. Se um dia for preciso medir uso, **10 contadores anônimos mandados ao mesmo intermediário do relato** respondem as perguntas que importam (ver "Decisões").
4. **A ligação erro → issue → agente** é uma só, e é a mesma do relato manual: o intermediário (Worker) recebe o erro (do botão ou do GlitchTip por webhook), **deduplica por impressão digital** e cria **uma** issue. Quem põe a etiqueta que dispara um agente é uma pessoa (ver a pesquisa do intermediário: texto de desconhecido é entrada hostil).

## Comparação

Legenda: "grátis" é o que a página de preços da própria ferramenta mostra hoje; **não conferi** o que está marcado assim.

| | Coleta sozinha numa extensão MV3 | Plano grátis | Auto-hospedar | Peso no pacote | Erro → issue do GitHub |
|---|---|---|---|---|---|
| **Sentry** | só o que você ligar: a documentação manda **não** usar `Sentry.init()` em extensão (polui o estado global e pode mandar o erro da extensão ao projeto Sentry do site) e criar um cliente manual, sem as integrações globais (`GlobalHandlers`, `BrowserApiErrors`, breadcrumbs). Ou seja, **os erros não vêm sozinhos**: é preciso ligar `error` e `unhandledrejection` à mão em cada contexto (service worker, painel, script de conteúdo) | Developer: 5.000 erros por mês, 1 usuário | possível, mas pede 4 CPUs, 16 GB de RAM mais 16 GB de swap e disco rápido; licença não é MIT | cerca de 74 KB, **25 KB comprimido** (pacote padrão de navegador, medido) | criar issue do GitHub a partir do Sentry: a documentação cita "gerenciamento manual de issues" para os planos Team, Business e Enterprise; **não conferi** se o alerta automático existe no plano grátis |
| **GlitchTip** | o mesmo SDK do Sentry (é compatível com os SDKs de cliente do Sentry), então o mesmo cuidado de ligar à mão; erros, desempenho, uptime e logs | 1.000 eventos por mês hospedado, 30 dias de retenção | **sim, é o ponto forte**: MIT, PostgreSQL 14+, recomendado 512 MB de RAM, mínimo de 256 MB | o do Sentry, 25 KB comprimido | alerta com **URL de webhook**; sem integração nativa com GitHub, então o Worker do relato recebe o webhook e cria a issue |
| **PostHog** | autocaptura de cliques e páginas, gravação de sessão, exceções, desempenho. **Em extensão, só o pacote "sem carregar código de fora"** (`module.no-external`): a documentação diz que isso desliga gravação, pesquisas e captura de exceções preguiçosas, e manda usar esse pacote para a loja de extensões | 1 milhão de eventos, 5.000 gravações, 100.000 exceções por mês | MIT, via Docker (instalador "hobby"); a documentação avisa que **não há suporte** para quem hospeda e que os recursos pagos não existem | **134 KB comprimido** (449 KB), medido na versão 1.456.2 | o erro vira "issue" dentro do PostHog; sair para o GitHub é por servidor de destino ou webhook; **não conferi** o detalhe |
| **Plausible** | **nada sozinho**: é para páginas; numa extensão só recebe eventos que você mandar à mão pela API de eventos (o `User-Agent` e o IP entram no cálculo de visitantes únicos) | a edição Community é grátis e AGPL; o plano hospedado **não conferi** | sim, AGPL, 2 GB ou mais (**não conferi** o mínimo) | zero (é uma chamada `fetch`) | não é para erros |
| **Umami** | **nada sozinho**: recebe eventos pela API (`/api/send`) que você manda | hospedado tem plano grátis (**não conferi** os números) | MIT, Node.js e PostgreSQL, leve | zero | não é para erros |
| **OpenTelemetry** | só o que você instrumentar; o SDK de navegador é marcado como **experimental** na documentação oficial | grátis, mas precisa de um coletor e de um destino (outra ferramenta) | você hospeda o coletor e o destino | grande; foge do "mínimo" | não é para erros do usuário final |
| **Nada de terceiros (anel próprio + Worker)** | exatamente o que você decidir: erros capturados por `error` e `unhandledrejection`, contadores, o id do último erro | grátis | já existe o Worker | **0 KB** | o mesmo Worker cria a issue |

Fontes dos números: pacote medido por mim baixando `bundle.min.js` do Sentry (versões 8.55.0 e 10.0.0, 74 KB, 25 KB comprimido) e `module.no-external.js` do `posthog-js` 1.456.2 (449 KB, 134 KB comprimido) e comprimindo com gzip; o resto vem das páginas e documentações listadas no fim. O Sentry atual do npm é a versão 11.21.0, que **não medi**.

## O que nunca pode sair (vale para qualquer opção)

Frases e Histórico, o texto da legenda e da seleção, qualquer URL ou domínio, título de aba, cookies, tudo do Anki (nomes de Baralho e de perfil, vocabulário), chaves, e-mail, nome e foto da conta. As ferramentas acima **coletam URL por padrão** (o Sentry anexa a URL da página ao erro e o PostHog guarda o endereço de cada página e dos elementos clicados; **li isso na documentação de cada um só por cima, e a spec tem de conferir campo a campo**). Numa extensão com script de conteúdo em `<all_urls>`, isso é o oposto do pedido. Então, para qualquer uma:

- **Lista de permitidos, como na pesquisa de o que anexar.** Antes de sair, um filtro da própria extensão (`beforeSend` no Sentry/GlitchTip) monta um evento novo só com campos permitidos e **joga fora o original**, em vez de limpar o original.
- Sem autocaptura, sem gravação de sessão, sem IP (o intermediário nem guarda), sem identificador que ligue ao Google ou ao Anki. O identificador de instalação é aleatório e **local**, gerado na primeira execução.
- Cada ferramenta de terceiros **recebe dado do usuário**. Se for uma delas, o dono vira "controlador" de dados e precisa de um subprocessador fora do Brasil, no caso do Sentry (EUA) e do PostHog Cloud (EUA ou União Europeia); isso pede a atenção da LGPD sobre transferência internacional. **Não consegui abrir o texto oficial da lei nesta pesquisa**, então a lista de artigos fica para o dono conferir com quem entende (a lei é a 13.709/2018; os pontos são: o que é dado pessoal, a base legal, o consentimento, os direitos da pessoa e a transferência internacional).

## Regras da Chrome Web Store que pesam

Fonte: [políticas do programa](https://developer.chrome.com/docs/webstore/program-policies/policies) e [FAQ de dados do usuário](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).

- **Código remoto é proibido no Manifest V3.** Nada de `<script src="https://...">` nem de executar texto vindo de fora. Isso corta o snippet padrão de **Google Analytics / gtag**, do Firebase Analytics e o carregador por CDN do Sentry ("loader"). O que serve é o pacote **dentro** da extensão (e por isso o `module.no-external` do PostHog).
- **Buscar uma configuração de fora é permitido**, desde que toda a lógica esteja no pacote.
- **Coletar dado é permitido para o propósito único e usos "operacionais"**, como manter e medir a confiabilidade (os relatos de erro entram aqui). Atividade de navegação só vale se for necessária a um recurso descrito com destaque.
- **Consentimento dentro da interface, antes de coletar**, descrito com destaque e fora da política de privacidade; a mudança de prática depois da instalação também exige aviso com destaque. Isso vale para erro automático. **O botão de reportar tem isso de graça** (a prévia é o consentimento); **o erro automático não tem**, e por isso é uma escolha do dono.
- A política de privacidade e o campo de práticas de privacidade da loja precisam dizer o que sai e para quem. Hoje ela não fala de relato nem de erro.
- Uma ferramenta nova com servidor próprio entra em `host_permissions` e em `docs/loja/permissoes.md`.

## Como o "ciclo" fecha, na prática

```
erro na extensão ─┐
                  ├─► Worker (o mesmo do relato) ─► deduplica ─► 1 issue pública, sem dado pessoal
botão "Reportar" ─┘     │                                           │
                        │                                           ▼
   (opcional) GlitchTip ┘                              uma pessoa lê e põe a etiqueta
        webhook                                         que dispara o agente (ready-for-agent)
                                                                    │
                                                                    ▼
                                                  agente reproduz com o e2e, conserta, abre PR
```

- **O id do último erro capturado** vai no relato: se o dono ligar o GlitchTip, a issue aponta para o erro completo (que fica no servidor do dono, não no repo público); se não ligar, o id aponta para o anel local, e o relato já leva o que cabe nele.
- **Impressão digital** para deduplicar: versão da extensão + código do erro + arquivo e linha do pacote. 200 pessoas com o mesmo bug viram uma issue com um contador.
- **Alvo do agente:** o texto da issue só diz "tela, Fonte, estado, código do erro, versão". O agente usa o harness e2e para reproduzir (ver a pesquisa de o que anexar).

## Decisões que esses dados permitiriam tomar

| Pergunta de produto | Dado mínimo (sem dado pessoal) | Precisa de ferramenta de terceiros? |
|---|---|---|
| Qual player quebra mais (Netflix, YouTube, Max, Kinopoisk...)? | contagem de relatos e de erros por `fonte` | não: o relato já leva a `fonte` |
| Quais telas geram mais relatos? | contagem por nome de tela | não |
| Qual versão tem mais erro, e uma correção funcionou? | erros por versão | não, com o Worker |
| Quem para no meio das Boas-vindas, e em qual passo? | contador por passo (o `pm_boas_vindas` já guarda o passo) | só um contador anônimo |
| A Mineração automática é usada? Quantas pessoas ligam? | "ligada ou não" por instalação, uma vez por dia | só um contador anônimo |
| Quantos Envios ao Anki acabam parcial ou com falha? | estágio final e contagens do Envio | só um contador anônimo |
| Quantas instalações ativas existem? | uma chamada por dia com o identificador aleatório | só um contador anônimo (a loja também dá instalações e desinstalações no painel do desenvolvedor, sem custo) |

Nenhuma dessas perguntas pede gravação de sessão, cliques nem URL. **Isso é o argumento para não adotar PostHog agora**: ele resolve um problema maior do que o do dono e traz de brinde o que a loja e a LGPD mais vigiam.

## Auto-hospedagem na VPS do dono

A máquina em que esta pesquisa rodou tem 4 CPUs e 15 GB de RAM, **com cerca de 5 GB livres** (a pesquisa não prova que essa é a VPS que o dono usaria para o produto). Nessa folga:

- **GlitchTip cabe com sobra** (256 a 512 MB, mais o PostgreSQL).
- **Sentry auto-hospedado não cabe** (16 GB mais swap, 4 CPUs).
- **PostHog "hobby"**: não conferi o mínimo de memória, e a própria documentação diz que não dá suporte; não vale a manutenção.
- Qualquer um exige: o próprio domínio com HTTPS, backup do banco, atualização de versão (o GlitchTip faz uma versão maior por ano, às vezes com quebra), e **um servidor a mais com dado de usuário para proteger**. Se a opção for só o anel local + Worker, nada disso existe.

## O que ficou sem conferir

- O alerta automático de criar issue do GitHub no plano grátis do Sentry.
- Números do plano grátis do Umami e do Plausible, e o mínimo de memória do PostHog hobby e do Plausible Community.
- O peso do Sentry 11 (medi 8.55.0 e 10.0.0).
- O texto da LGPD (o site oficial recusou a conexão).
- Como o GlitchTip se comporta num service worker do Manifest V3 (não rodei; o SDK do Sentry funciona nesse ambiente com cliente manual, e o GlitchTip usa o mesmo protocolo).

## Fontes

- Sentry: [Shared Environments / Browser Extensions](https://docs.sentry.io/platforms/javascript/best-practices/browser-extensions/), [preços](https://sentry.io/pricing/), [requisitos do auto-hospedado](https://develop.sentry.dev/self-hosted/), [integração com GitHub](https://docs.sentry.io/product/integrations/source-code-mgmt/github/).
- GlitchTip: [início e preços](https://glitchtip.com/pricing), [instalação](https://glitchtip.com/documentation/install), [alertas com webhook](https://glitchtip.com/documentation/error-tracking), licença MIT em `gitlab.com/glitchtip/glitchtip-backend`.
- PostHog: [preços](https://posthog.com/pricing), [uso do JS e o pacote sem código externo](https://posthog.com/docs/libraries/js/features), [auto-hospedagem](https://posthog.com/docs/self-host).
- Plausible: [API de eventos](https://plausible.io/docs/events-api), [auto-hospedagem](https://plausible.io/docs/self-hosting). Umami: [enviar eventos](https://umami.is/docs/api/sending-stats), [instalação](https://umami.is/docs/install). OpenTelemetry: [JavaScript no navegador](https://opentelemetry.io/docs/languages/js/getting-started/browser/).
- Chrome: [políticas da Chrome Web Store](https://developer.chrome.com/docs/webstore/program-policies/policies), [FAQ de dados do usuário](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [ciclo de vida do service worker](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) (30 s sem eventos e ele dorme: um envio de erro tem de caber nisso).
- No repo: `docs/loja/permissoes.md`, `docs/adr/0005-um-grupo-pequeno-agora-assinatura-depois.md`, `manifest.json`, e as outras duas pesquisas desta pasta.
