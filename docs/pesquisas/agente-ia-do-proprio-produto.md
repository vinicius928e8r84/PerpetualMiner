# Onde roda e quanto custa a IA do próprio PerpetualMiner

Pesquisa do ticket #1046, do mapa "PerpetualMiner agêntico e Cartão 100x mais barato" (#1035). A pergunta: como a extensão pode ter uma IA que conversa e chama ferramentas sem a pessoa configurar nada (sem ChatGPT, sem Claude, sem chave), com a mesma experiência para todo mundo, e quanto isso custa por pessoa. Só pesquisa: nenhuma conta foi criada, nenhuma API paga foi chamada e nada foi instalado. Todas as fontes estão linkadas no texto e foram lidas em **2026-12-10**. Preço e limite mudam: os números valem para essa data.

## Resposta curta

1. **A IA embutida no Chrome (Gemini Nano) não serve como caminho principal.**
   - Não aceita português.
   - Só roda em computador com GPU de mais de 4 GB ou com 16 GB de RAM, e com 22 GB livres no disco.
   - No Chrome estável, ainda não chama ferramentas.
   - Onde não roda, a pessoa fica sem IA, então seria preciso um serviço de reserva de qualquer jeito.
2. **Um modelo no computador da pessoa também não serve.**
   - **WebLLM:** download de 1 a 4,5 GB e exige WebGPU. Só três modelos de 7 a 8 bilhões de parâmetros (4 a 5 GB de memória de vídeo) chamam ferramentas oficialmente.
   - **Complemento do Anki:** só usa a biblioteca padrão do Python (ADR 0050), então não roda modelo. Dependeria de a pessoa instalar o Ollama.
3. **Um serviço nosso dá a mesma experiência para todo mundo.**
   - Custa menos de US$ 0,01 por configuração inicial e de US$ 0,02 a 0,20 por pessoa por mês de uso leve, conforme o modelo.
   - Há vários modelos baratos que chamam ferramentas: Qwen3.7-Flash, GLM-4.7-Flash, Gemma 4, GPT-6 Luna, DeepSeek Flash e Gemini Flash-Lite.
4. **Recomendação: um Cloudflare Worker nosso com o Workers AI.**
   - É o mesmo padrão do Worker do relato que já está no repo.
   - Modelo inicial: o GLM-4.7-Flash ou o Gemma 4 26B.
   - Cerca de US$ 0,003 por configuração inicial e US$ 0,04 por pessoa por mês.
   - O grátis diário cobre umas 40 configurações iniciais por dia.
   - O modelo fica atrás do Worker, então trocar de fornecedor não mexe na extensão.
5. **O abuso sem login se barra com contadores no Worker:** por instalação, por rede, e um teto global em dólares por dia. O App Check do Firebase não tem caminho para extensões, e o limite de gasto do Cloudflare não conta o Workers AI.
6. **A Chrome Web Store exige:**
   - uma tela de aceite dentro da extensão antes do primeiro envio;
   - a política de privacidade listando o Cloudflare e o fornecedor do modelo;
   - os campos de privacidade da loja atualizados;
   - nenhum código vindo de fora.

## Caminho 1: a IA embutida no Chrome (Gemini Nano)

Fontes: [APIs embutidas](https://developer.chrome.com/docs/ai/built-in-apis) (atualizada em 2 de dezembro de 2026), [Prompt API](https://developer.chrome.com/docs/ai/prompt-api), [explicação da Prompt API](https://github.com/webmachinelearning/prompt-api).

| Ponto | O que a fonte diz |
|---|---|
| O que existe para extensões | Prompt API desde o Chrome 138, com a permissão `"aiLanguageModelOriginTrial"`. Translator, Language Detector e Summarizer desde o 138 no desktop. Writer, Rewriter e Proofreader só em teste para desenvolvedores. |
| Modelo | Gemini Nano, baixado à parte no primeiro uso. `create()` precisa de um gesto da pessoa e emite o progresso do download. |
| Máquinas | Windows 10/11, macOS 13+, Linux, ou só Chromebook Plus. Não roda no Android nem no iOS. GPU com **mais de 4 GB**, ou **16 GB de RAM** e 4 núcleos. **22 GB livres** no disco do perfil e rede sem franquia no download. Abaixo de 10 GB livres, o modelo é apagado. |
| Tamanho | Sem número: "significativamente menor" que os 22 GB; o atual aparece em `chrome://on-device-internals`. |
| Idiomas | Só **`en`, `ja`, `es`, `de`, `fr`**. Um idioma fora da lista faz `create()` rejeitar. **Português não está na lista**, e as telas do produto são em português (`lib/voz/`). |
| Ferramentas | A explicação da API tem `tools` em laço aberto: o modelo devolve um `LanguageModelToolCall`, e a extensão executa a ferramenta. A mudança entrou em 6 de outubro de 2026. Mas a funcionalidade está **Proposed, sem versão do Chrome** ([chromestatus](https://chromestatus.com/feature/5085580563841024)), e a página do Chrome não fala de ferramentas. Só existe saída presa a um JSON Schema (`responseConstraint`). |
| Onde não roda | Nada no Chrome. O modo híbrido do Firebase AI Logic cai para a nuvem; no aparelho, ele **não aceita chamada de função nem conversa de vários turnos** e pede Chrome 139+ com flags ([híbrido](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started)). |
| Custo | Zero. Depois do download, nada sai do computador. |

**Veredito:** não dá "a mesma experiência para todo mundo". Pode servir no futuro para tarefas pequenas, se o português entrar na lista. Não achei número oficial de quantos computadores cumprem os requisitos.

## Caminho 2: um modelo pequeno no computador da pessoa

**Na extensão (WebLLM).**

- **O que é:** roda modelos com WebGPU, tem API no formato da OpenAI e exemplos de extensão, inclusive no service worker ([README](https://github.com/mlc-ai/web-llm)). Os autores medem "até 80% do desempenho nativo" ([arXiv 2412.15803](https://arxiv.org/abs/2412.15803)).
- **WebGPU no Chrome:** desde o 113, no Windows (Direct3D 12), no macOS e no ChromeOS. Linux "em breve" ([WebGPU](https://developer.chrome.com/docs/web-platform/webgpu/overview)).
- **Chamada de função oficial:** só em `functionCallingModelIds`, que lista Hermes-2-Pro-Llama-3-8B, Hermes-2-Pro-Mistral-7B e Hermes-3-Llama-3.1-8B ([`src/config.ts`](https://github.com/mlc-ai/web-llm/blob/main/src/config.ts)).

Memória de vídeo (do `config.ts`) e download dos pesos (da API do Hugging Face), versão q4f16:

| Modelo | Memória de vídeo | Download |
|---|---|---|
| Qwen3-1.7B | 2.037 MB | 0,98 GB |
| Qwen3.5-2B | 2.245 MB | 1,08 GB |
| Qwen3-4B | 3.432 MB | 2,28 GB |
| Hermes-2-Pro-Mistral-7B (ferramentas) | 4.033 MB | não conferido |
| Hermes-3-Llama-3.1-8B (ferramentas) | 4.876 MB | 4,53 GB |

- **Loja:** o WASM do WebLLM é código e teria de ir no pacote. Por padrão, ele vem de `raw.githubusercontent.com`, o que o Manifest V3 proíbe. Os pesos são dados e podem ser baixados ([remote hosted code](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code)).
- **Para a pessoa:** um download de gigabytes e uma GPU que aguente o modelo. Sem isso, nada funciona.

**No complemento do Anki.** Não roda modelo (ADR 0050). Só poderia repassar o pedido a um servidor local como o Ollama, que chama ferramentas ([tool calling](https://docs.ollama.com/capabilities/tool-calling)) e no Windows pede Windows 10 22H2+ e drivers recentes ([Windows](https://docs.ollama.com/windows)). Seria instalar um programa e baixar um modelo antes do primeiro minuto. **Descartado.**

## Caminho 3: um serviço nosso que chama um modelo barato

### Onde o serviço roda

| Opção | Custo fixo e limites | Fonte |
|---|---|---|
| **Cloudflare Worker + Workers AI** (recomendada) | **Worker:** plano grátis com 100 mil pedidos por dia e 10 ms de CPU por pedido, sem cobrar o tempo de espera; plano pago de US$ 5 por mês. **Workers AI:** **10.000 Neurons grátis por dia** nos dois planos; acima disso, US$ 0,011 por 1.000 Neurons, só no plano pago; 300 pedidos por minuto para modelos de texto. **Durable Objects** com SQLite existem no plano grátis. | [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [preço do Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [limites](https://developers.cloudflare.com/workers-ai/platform/limits/) |
| Worker chamando outro fornecedor | O mesmo; a chave do fornecedor fica como segredo do Worker | idem |
| Firebase AI Logic (o SDK chama o Gemini direto) | O nível grátis do Gemini funciona no plano Spark; o pago exige o Blaze, com cartão. O limite "por usuário" é de **100 pedidos por minuto**, igual para todos e **nunca para um usuário específico**. | [preços](https://firebase.google.com/docs/ai-logic/pricing), [limites](https://firebase.google.com/docs/ai-logic/quotas) |
| Cloud Functions do Firebase | Exige o Blaze. 2 milhões de chamadas por mês grátis. | [preços do Firebase](https://firebase.google.com/pricing) |

**Por que não o Firebase AI Logic, mesmo o repo já usando o Firebase:**

- **A proteção dele é o App Check** ([AI Logic e App Check](https://firebase.google.com/docs/ai-logic/app-check)). Na web, o App Check usa o reCAPTCHA Enterprise, que tem dois problemas numa extensão:
  - a chave é presa a uma lista de domínios ([provedor reCAPTCHA](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider));
  - o script vem de fora do pacote, o que a loja proíbe.
- **A saída é um "provedor próprio"**, que exige um servidor nosso ([provedor próprio](https://firebase.google.com/docs/app-check/web/custom-provider)). Aí o servidor volta a existir.
- **Exigiria embutir um SDK:** o repo fala com o Firebase só por REST, sem SDK (`lib/nuvem-do-firestore.js`).

### Os modelos baratos que chamam ferramentas

Preços por 1 milhão de tokens, em US$, sem cache e sem lote. Todos têm chamada de ferramentas documentada.

| Modelo | Onde | Entrada | Saída | Observação | Fonte |
|---|---|---|---|---|---|
| Qwen3.7-Flash | Alibaba, Singapura, escopo "International", pedidos de até 32 mil tokens | 0,030 | 0,130 | No escopo "Global", 0,028 / 0,110 | [preços](https://www.alibabacloud.com/help/en/model-studio/model-pricing), [ferramentas](https://www.alibabacloud.com/help/en/model-studio/qwen-function-calling) |
| Granite 4.0 H Micro | Workers AI | 0,017 | 0,112 | Bem pequeno; português não medido | [preço](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| **GLM-4.7-Flash** | Workers AI | 0,060 | 0,400 | Contexto de 131 mil tokens; retenção zero | [modelo](https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/) |
| **Gemma 4 26B A4B** | Workers AI | 0,10 | 0,30 | Contexto de 256 mil tokens; retenção zero | [modelo](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) |
| GPT-6 Luna | OpenAI | 0,10 | 0,50 | O raciocínio vem em "medium" e se paga como saída. No Chat Completions, a chamada de função só funciona com `reasoning_effort: none`. Flex e Batch custam a metade. | [modelo](https://developers.openai.com/api/docs/models/gpt-6-luna) |
| DeepSeek Flash (V4.1) | DeepSeek | 0,15 fora do pico / 0,30 no pico | 0,60 / 1,20 | Pico: 01h–04h e 06h–10h UTC, dias úteis. No Workers AI, 0,30 / 1,20, só no plano pago. | [preços](https://api-docs.deepseek.com/quick_start/pricing/) |
| Gemini 3.1 Flash-Lite | Google, nível pago | 0,25 | 1,50 | No nível grátis, **o conteúdo é usado para melhorar os produtos do Google** | [preços](https://aistudio.google.com/docs/pricing) |
| Gemini 3.5 Flash-Lite | Google, nível pago | 0,30 | 2,50 | | idem |

**Fora da tabela:**

- o Qwen3-30B no Workers AI, descontinuado em 20 de novembro de 2026 ([modelo](https://developers.cloudflare.com/workers-ai/models/qwen3-30b-a3b-fp8/));
- o Kimi e o GLM-5.x, que custam de US$ 0,95 a 1,40 por milhão de tokens de entrada.

## Custos por pessoa

Uma estimativa, não uma medição. As hipóteses:

- **Configuração inicial:** 8 chamadas ao modelo. Cada uma leva cerca de 4.000 tokens de entrada (instruções, ferramentas e o histórico) e 200 de saída, sem raciocínio. Total: **32 mil tokens de entrada e 1.600 de saída**.
- **Mês de uso leve:** 30 conversas de 4 chamadas. Total: **480 mil tokens de entrada e 24 mil de saída**.
- Sem cache. A entrada repetida em cache custa de 1% a 10% do preço, então o real tende a ser menor.

| Modelo | Configuração inicial | Mês leve | 1.000 pessoas por mês |
|---|---|---|---|
| Qwen3.7-Flash | US$ 0,0012 | US$ 0,018 | US$ 18 |
| GLM-4.7-Flash | US$ 0,0026 | US$ 0,039 | US$ 39 |
| Gemma 4 26B | US$ 0,0037 | US$ 0,055 | US$ 55 |
| GPT-6 Luna | US$ 0,0040 | US$ 0,060 | US$ 60 |
| DeepSeek Flash, fora do pico | US$ 0,0058 | US$ 0,086 | US$ 86 |
| Gemini 3.1 Flash-Lite | US$ 0,0104 | US$ 0,156 | US$ 156 |
| DeepSeek Flash, no pico | US$ 0,0115 | US$ 0,173 | US$ 173 |
| Gemini 3.5 Flash-Lite | US$ 0,0136 | US$ 0,204 | US$ 204 |

**O grátis do Workers AI com o GLM-4.7-Flash** (5.500 Neurons por milhão de tokens de entrada e 36.400 por milhão de saída, segundo a [página de preços](https://developers.cloudflare.com/workers-ai/platform/pricing/)):

- uma configuração inicial gasta cerca de 234 Neurons, então os 10.000 diários cobrem **cerca de 42 por dia**;
- uma pessoa em uso leve gasta cerca de 117 por dia, então o grátis cobre **cerca de 85 pessoas ativas**.

### O que a pessoa faz e vê

| Caminho | O que a pessoa faz | O que vê | Tempo de resposta |
|---|---|---|---|
| Gemini Nano | Nada, se o computador cumpre os requisitos | Uma espera de download na primeira vez. Fora dos requisitos ou em português, não há IA. | Não medido; sem rede depois do download |
| WebLLM | Espera um download de 1 a 4,5 GB | Uma barra de progresso. Sem WebGPU, não há IA. | Não medido |
| Complemento + Ollama | Instala um programa e baixa um modelo | Um passo fora da extensão | Não medido |
| **Serviço nosso** | **Nada** além de aceitar a tela de dados uma vez | A mesma conversa em qualquer computador | **Não medido** (exigiria conta e gasto). Cada chamada é uma ida e volta pela rede, e uma conversa com ferramentas encadeia várias. |

## Limitar o gasto e barrar abuso sem login

O endereço do serviço fica no pacote, então qualquer pessoa pode chamá-lo. O Worker do relato já resolveu o mesmo problema (`relato/worker/LEIA-ME.md`, `docs/pesquisas/relato-de-bug-sem-token.md`), e o esquema se repete:

1. **Limite por instalação.**
   - **Identificador:** um identificador aleatório criado na primeira vez.
   - **O que conta:** o Durable Object conta **tokens** por dia e por mês, não só pedidos.
   - **Ao estourar:** o Worker responde "volte amanhã".
2. **Limite por rede**, com o IP só como um HMAC (um resumo com segredo), como no relato.
3. **Teto global em dólares por dia**, contado pelo Worker com os tokens que o modelo devolve. É o único freio real:
   - o limite de gasto do Workers só conta pedidos e CPU, **não o Workers AI** ([Workers, "Control usage costs"](https://developers.cloudflare.com/workers/platform/pricing/));
   - no Gemini, o freio por gasto é por projeto e por janela de 10 minutos, de US$ 10 no Tier 1 ([limites do Gemini](https://aistudio.google.com/docs/rate-limits)).
4. **O rate limit pronto do Cloudflare é só a primeira barreira.** Ele conta em janelas de 10 ou 60 segundos, em cada local separadamente, e "pode passar do limite" ([Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)).
5. **A Conta aumenta o limite depois do primeiro minuto.**
   - **Com login:** quem entra na Conta Google ganha um limite maior, contado pelo uid.
   - **Login anônimo do Firebase:** dá um uid sem pedir nada ([REST do Auth](https://firebase.google.com/docs/reference/rest/auth); grátis até 50 mil usuários ativos por mês, [preços](https://firebase.google.com/pricing)). Mas um script também cria uids à vontade, então ele **não protege mais** que o identificador aleatório.
6. **Só ferramentas fechadas.** O modelo escolhe entre as ferramentas da extensão, e a extensão confere os argumentos antes de agir. Isso protege contra instruções injetadas por uma página ou por uma legenda.

## O que a Chrome Web Store exige

| Exigência | O que fazer | Fonte |
|---|---|---|
| Uso limitado | Mandar ao modelo só o necessário ao propósito único. Nenhuma pessoa lê os dados, salvo as exceções da política. | [Limited Use](https://developer.chrome.com/docs/webstore/program-policies/limited-use) |
| Divulgação destacada e aceite | Uma tela **dentro da extensão**, com aceite explícito **antes** do envio. A loja e a política de privacidade não bastam. Mudar a prática depois da instalação exige nova divulgação, então quem já tem a extensão também vê a tela. | [User Data FAQ, item 10](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), [políticas](https://developer.chrome.com/docs/webstore/program-policies/policies) |
| Política de privacidade | Listar **todas as partes** que recebem os dados: o Cloudflare e o fornecedor do modelo. O endereço está em `docs/loja/praticas-de-privacidade.md`. | [políticas](https://developer.chrome.com/docs/webstore/program-policies/policies) |
| Campos de privacidade da loja | Atualizar. Se contradisserem o comportamento da extensão, ela pode ser removida. | [campos](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) |
| Transmissão segura | HTTPS | [User Data FAQ, itens 8 e 9](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) |
| Sem código de fora | A lógica fica no pacote, e "operações no servidor com dados" são permitidas. A resposta do modelo só escolhe ferramentas que já existem no pacote; nunca vira código executado. | [políticas, Manifest V3](https://developer.chrome.com/docs/webstore/program-policies/policies) |

O que segue é **leitura minha, não regra da loja**: o nível grátis do Gemini usa o conteúdo para melhorar os produtos do Google, e isso é difícil de justificar como "necessário ao propósito único". Se o Gemini for o escolhido, deve ser o nível pago.

## Recomendação

**Um Cloudflare Worker com o Workers AI, no esquema do Worker do relato.** É o único caminho que dá a mesma experiência em qualquer computador, em português, sem a pessoa fazer nada além de aceitar a tela de dados.

- **Custo:** menos de US$ 0,01 por configuração inicial e de US$ 0,02 a 0,20 por pessoa por mês, conforme o modelo. As primeiras dezenas de pessoas por dia cabem no grátis.
- **Modelo inicial:** o GLM-4.7-Flash ou o Gemma 4 26B, no próprio Cloudflare: um fornecedor só, retenção zero e nenhuma chave extra.
- **Alternativas, se o português desses dois for ruim:** o Qwen3.7-Flash, que tem o menor preço, ou o GPT-6 Luna, do fornecedor que o produto já usa nos Cartões. Os dois entram atrás do mesmo Worker.
- **O Gemini Nano** pode virar um atalho grátis no futuro, se o Chrome aceitar português e lançar a chamada de ferramentas.

## O que ficou sem conferir

- **Qualidade da chamada de ferramentas em português e tempo de resposta** de cada modelo. Medir exige conta e gasto, e o ticket proíbe os dois. É o primeiro passo da implementação: um roteiro fixo de configuração inicial rodado em 3 ou 4 modelos.
- **Tamanho real do Gemini Nano** e quantos computadores cumprem os requisitos.
- **Download dos pesos do Hermes-2-Pro-Mistral-7B.**
- **App Check numa extensão:** a documentação não fala de extensões.
- **Dados fora do Cloudflare:** onde a DeepSeek guarda os dados, e o que significam os escopos "International" e "Global" da Alibaba.
- **O Worker do relato ainda não está no ar** (#974). A conta do Cloudflare e o domínio são pré-requisitos comuns aos dois Workers.

No repo: ADRs 0012, 0013, 0050 e 0059; `relato/worker/wrangler.toml` (vínculo `AI`, Durable Object `EstadoDoRelato`); `docs/loja/praticas-de-privacidade.md`.
