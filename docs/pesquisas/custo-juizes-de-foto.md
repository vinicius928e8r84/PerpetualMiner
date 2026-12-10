# Juízes de foto baratos: modelos de visão, inclusive chineses, e ranquear sem modelo pago

Pesquisa do #1038 (mapa #1035). Hoje: 2026-12-10, data de leitura de todas as fontes. Sem contas, sem API paga, sem dados do dono. Todo custo é **conta com o preço publicado, não medição**; quem mede é o #1043.

## Resposta curta

1. **O juiz de hoje custa ~US$ 0,0136 por Cartão:** 24 fotos de ~1024×768 no `gpt-4.1-mini` (~1.245 tokens cada) mais o texto. Bate com os US$ 0,012 do mapa.
2. **`detail: low` não economiza nada no `gpt-4.1-mini`:** nele `low`, `high` e `auto` têm a mesma regra (2048 px, 6.144 blocos de 32 px, ×1,62). O que economiza é **mandar a miniatura de 600 px do Openverse**: ~2,2x sem trocar de modelo.
3. **O `gpt-4.1-mini` sai do ar em 14/01/2027**, e a OpenAI indica o `gpt-6-luna`. Ele custa ¼ por token. Com miniatura, `detail: low` e raciocínio `none`: **~US$ 0,0010 por Cartão (13x)**, com a mesma chave e o mesmo adaptador.
4. **Juiz em duas etapas:** um filtro grátis (dados do Openverse e/ou SigLIP 2 local) deixa 8 finalistas para um juiz barato: **US$ 0,0002–0,0004 por Cartão (35x–70x)**. Com 4 finalistas: US$ 0,00012–0,00023 (60x–115x).
5. **100x só no juiz dá no papel, no limite:** só os mais baratos com 4 finalistas chegam a ~US$ 0,00013. Daí para baixo pesa o **texto fixo e a resposta**, não a foto. Para o Cartão **inteiro** caber em US$ 0,0003, o juiz pago precisa ser pulado quando o filtro tem certeza, ou ser grátis (GLM-4.6V-Flash).
6. **Embedding por API sai mais caro que um juiz barato com miniaturas** (US$ 0,0024–0,0039 por 24 fotos): o filtro de embeddings só vale local, na extensão ou num servidor nosso.
7. **Os chineses mais baratos** (GLM-4.6V-FlashX, seed-2-0-mini, qwen3.8-flash) ganham por centavos de `gpt-6-luna`, Haiku 5.5 e Gemini 2.5 Flash-Lite, e declaram não treinar com os dados. O DeepSeek guarda na China.
8. **Lista curta para o #1043:** veja a seção dela. Cada candidato custa de US$ 0 a 0,10 em 100 Cartões; o controle, US$ 1,36.

## O que o juiz faz hoje (código)

- **Um pedido com até 24 fotos:** 8 por consulta, até juntar 24 (`engine/image_pipeline.py:45-46`). Se houver imagem gerada, um 2º pedido compara 2 imagens.
- **Foto cheia, sem `detail`:** `download_candidate` tenta `url` (a original, até 25 MB) antes de `thumbnail`; `_image_data_url` manda o arquivo inteiro em base64; sem `detail`, vale `auto`.
- **A resposta pede nota e motivo para cada candidata** (`_SYSTEM` ≈ 450 tokens): com 24 fotos, passa de 600 tokens de saída.
- **O motor roda no complemento:** Python 3.9, só a biblioteca padrão; ONNX não roda lá. Reduzir a foto caberia ao adaptador Qt (`complemento/imagem_qt.py`).
- **`provedores.ADAPTADORES` só tem a OpenAI**; `modelos_da_ia.json` tem `saida: null` em todos.
- **`_record_cost` grava o `usage`:** dali o benchmark lê os tokens reais.

**Conta do `gpt-4.1-mini`** ([visão](https://developers.openai.com/api/docs/guides/images-vision)): 1024×768 = 1.245 tokens; 600×450 = 462; 4000×3000 = 4.977; teto 9.953. 24 × 1.245 = 29.880 tokens × US$ 0,40/M = US$ 0,012.

## Como cada fornecedor cobra a imagem

Preços por 1M tokens (entrada / saída). "600×450" são os tokens de uma miniatura do Openverse pela regra publicada.

| Modelo | Preço | Regra da imagem | 600×450 | Imagens por pedido | Onde e região | Dados enviados |
|---|---|---|---|---|---|---|
| `gpt-4.1-mini` (OpenAI) | 0,40 / 1,60; Batch 0,20 / 0,80 | blocos de 32 px ×1,62; `low` = `high` = `auto` | 462 | até 1.500 e 512 MB | API OpenAI; residência UE | não treina; logs de abuso ≤ 30 dias; ZDR |
| `gpt-6-luna` (OpenAI) | 0,10 / 0,50; cache 0,01; Batch 0,05 / 0,25 | **não publicada**; estimada como a do `gpt-5.6-luna` (`low` ≤ 512², ×1,2) | 231 (est.) | idem | idem; regional +10% | idem |
| `gemini-2.5-flash-lite` (Google) | 0,10 / 0,40 | 258 se os dois lados ≤ 384 px; senão ladrilhos de 768 px, 258 cada | ~1.032; 258 em 384×288 | até 3.600 | também compatível com OpenAI; **só para quem já usou o 2.5** | pago: não usa; grátis: usa e humanos leem; EEE/Suíça/RU só pago |
| `gemini-3.1-flash-lite` (Google) | 0,25 / 1,50 | `media_resolution` low 280, padrão 1.120 | 280 | idem | sai do ar 07/05/2027 | idem |
| `claude-haiku-5-5` (Anthropic) | 0,10 / 0,50; Batch 0,05 / 0,25 | ⌈l/28⌉×⌈a/28⌉, teto ~1.560 | 374 (165 em 400×300) | até 600 | API Messages (adaptador novo); só EUA ×1,1 | não guarda por padrão; não treina |
| Ministral 3 3B (Mistral) | 0,10 / 0,10 (8B: 0,15 / 0,15) | ≈ l×a/784 | 344 | **no máximo 8** | Chat Completions; UE | ZDR no pago; treino tem opt-out |
| `qwen3.8-flash` (Alibaba) | 0,15 / 0,47 (global 0,113 / 0,382) | 32×32 px por token; `max_pixels` padrão = 2.560 tokens | ~264 | até 2.048 | Singapura ou Pequim; compatível OpenAI | não treina; guarda ≤ 30 dias; ZDR |
| `GLM-4.6V-FlashX` / `-Flash` (Z.ai) | 0,04 / 0,40 / **grátis** | **não publicada** | ? | não achei | `api.z.ai`, Chat Completions; Singapura | não treina (salvo abuso e feedback) |
| `seed-2-0-mini` (BytePlus, o Doubao internacional) | 0,10 / 0,40 (prov. Flex: 0,05 / 0,20) | `low` ≈ 1.764 px por token, até 1.280; **padrão `high` = 1.280 fixos** | ~153 (`low`) | até 3.600 | Johor e Dublin; SDK OpenAI | não treina sem autorização |
| `deepseek-flash` (DeepSeek) | 0,15 / 0,60 fora do pico; 0,30 / 1,20 no pico | aumenta abaixo de ~544², reduz acima de ~1300², **≤ 1.024 tokens** | ~179 (est.) | até 600 | compatível OpenAI; **raciocínio ligado por padrão** | dados na China; privacidade fala em treinar (opt-out) |
| `step-1o-turbo-vision` (StepFun) | 0,36 / 1,15 | 169 por imagem no padrão | 169 | — | API própria | acesso antecipado permite treinar |
| `qwen4-35b-a3b` (OpenRouter) | 0,024 / 0,144 (int4) a 0,06 / 0,36 (Alibaba) | Qwen | ~264 | — | escolhe-se o provedor | `data_collection: "deny"`, `zdr: true` |

**Ficam fora:**

- MiniMax-M3.1-Flash (0,15 / 0,60): ~1k–3k tokens por imagem, raciocínio padrão `max`, termos permitem usar os dados.
- Kimi k3.1-pro (2 / 10): preço.

O OpenRouter não põe margem (5,5% na compra de crédito no cartão) e tem modelos `:free`. No Workers AI, Gemma 4 26B custa 0,10 / 0,30. Doubao na China continental não entrou.

### O que a OpenAI permite sem trocar de modelo

- **`detail: low`:** nenhum efeito no `gpt-4.1-mini`. No `gpt-4o-mini`, `low` custa 2.833 tokens fixos por foto, mais caro que a foto cheia.
- **Miniatura:** de 1.245 (ou até 9.953) para 462 tokens. O Openverse já a dá em `thumbnail`: 600 px, JPG qualidade 80 ([`thumbnails.py`](https://github.com/WordPress/openverse/blob/main/api/conf/settings/thumbnails.py)).
- **Batch:** metade do preço, mas responde em até 24 h. Não serve para o Envio, que espera a foto ([Batch](https://developers.openai.com/api/docs/guides/batch)).
- **Cache:** a instrução fixa tem ~450 tokens, abaixo do mínimo de 1.024; as fotos mudam. **Ganho ≈ 0** ([cache](https://developers.openai.com/api/docs/guides/prompt-caching)).
- **`gpt-6-luna`:** 4x mais barato por token, e a troca é obrigatória até 14/01/2027 ([desativações](https://developers.openai.com/api/docs/deprecations)).

## Ranquear sem modelo de linguagem

**Dados que a busca já devolve (grátis).** O Openverse entrega por foto `width`, `height`, `filesize`, `filetype`, `title`, `tags` (com `accuracy` nas etiquetas de máquina), `fields_matched`, `mature`, `license` e `source`. Regras para testar:

- descartar o lado menor abaixo de ~300 px, e `svg`/`gif`;
- preferir a foto cuja consulta casou no título ou nas etiquetas;
- preferir etiqueta de máquina com `accuracy` alta que tenha o sujeito visual;
- tirar duplicatas.

A #1037 chegou ao mesmo filtro. O efeito na escolha **não está medido**.

**Embeddings (CLIP, SigLIP e sucessores):**

| Opção | Tamanho ou preço | Licença |
|---|---|---|
| **SigLIP 2** base 224, ONNX | visão 94,5 MB (q4f16 54,6), texto 283 MB; multilíngue | Apache-2.0 |
| CLIP ViT-B/32, ONNX (Xenova) | visão 89 MB, texto 64,5 MB; inglês | MIT |
| MobileCLIP S0, ONNX (Xenova) | visão 11,8 MB, texto 42,8 MB | "other" (conferir) |
| Clipstral (Mistral) | 1,24 B parâmetros; preço da API não publicado | Apache-2.0 |
| Gemini Embedding 2 (API) | US$ 0,00012 por imagem (Batch 0,00006); 24 fotos = US$ 0,0029 | — |
| Vertex `multimodalembedding` (API) | US$ 0,0001 por imagem; 24 fotos = US$ 0,0024 | — |
| Voyage multimodal-3.5 (API) | US$ 0,60 por bilhão de pixels; 24 fotos 600×450 = US$ 0,0039 | — |

O MobileCLIP2 (Apple) fica fora: licença só para pesquisa. **Onde roda:** na extensão, com transformers.js (download único de 150 a 380 MB; mas hoje quem baixa as fotos é o complemento), ou num servidor nosso (#1046). No complemento, não.

**Limite:** o embedding mede "a foto parece o texto"; o `_SYSTEM` julga também memória, marca d'água e colagem. É **primeira etapa, não juiz final**.

## Juiz em duas etapas

1. **Grátis:** filtro de dados e, onde puder rodar, SigLIP 2 para ordenar. Sobram 8 ou 4 finalistas.
2. **Barato:** juiz de visão só nos finalistas, com miniatura (384 px no Gemini 2.5, 400 px no Haiku), `detail: low`, raciocínio desligado e resposta curta (`best_index`, `best_score`, `verdict`).
3. **Pular o juiz** quando a 1ª do SigLIP tiver larga vantagem sobre a 2ª. A calibração é no #1043.

## Comparação: custo em 100 Cartões

**Premissas** (conta minha): entrada de 500 tokens + 40 por candidata; saída de 50 + 25 por candidata (o formato de hoje); sem raciocínio nem 2º pedido. "x" = custo de hoje ÷ custo da linha.

| Juiz e ajuste | Tokens/foto | 24 fotos (US$) | 8 finalistas | 4 finalistas | x (24 / 8 / 4) |
|---|---|---|---|---|---|
| `gpt-4.1-mini`, foto cheia (**hoje**) | 1.245 | 1,358 | 0,471 | 0,250 | 1 / 3 / 5 |
| `gpt-4.1-mini`, miniatura | 462 | 0,606 | 0,221 | 0,124 | 2 / 6 / 11 |
| `gpt-6-luna`, `low` (est.) | 231 | 0,103 | 0,039 | 0,023 | 13 / 35 / 58 |
| `gpt-6-luna` Batch (fora do Envio) | 231 | 0,051 | 0,020 | 0,012 | 26 / 69 / 116 |
| `claude-haiku-5-5`, 400×300 | 165 | 0,087 | 0,034 | 0,021 | 16 / 40 / 66 |
| `gemini-2.5-flash-lite`, 384×288 | 258 | 0,103 | 0,039 | 0,023 | 13 / 35 / 59 |
| `qwen3.8-flash` global | 264 | 0,113 | 0,043 | 0,025 | 12 / 32 / 54 |
| `seed-2-0-mini`, `low` | 153 | 0,077 | 0,030 | 0,019 | 18 / 45 / 73 |
| `GLM-4.6V-FlashX`, se ~344 | 344 | 0,065 | 0,024 | 0,014 | 21 / 56 / 96 |
| `GLM-4.6V-FlashX`, se 1.280 | 1.280 | 0,155 | 0,054 | 0,029 | 9 / 25 / 47 |
| `GLM-4.6V-Flash` | ? | 0 | 0 | 0 | grátis |
| Ministral 3 3B | 344 | 0,104 | 0,038 | 0,022 | 13 / 36 / 62 |
| `deepseek-flash` fora do pico (est.) | 179 | 0,125 | 0,049 | 0,030 | 11 / 28 / 46 |
| `qwen4-35b-a3b` (Alibaba, via OpenRouter) | 264 | 0,070 | 0,027 | 0,016 | 19 / 51 / 86 |

Com 24 fotos, fora da tabela: `gemini-3.1-flash-lite` low 0,302; `step-1o-turbo-vision` 0,273; `seed-2-0-mini` sem `low` 0,348; `gpt-4o-mini` low 1,081. Os filtros custam US$ 0.

## Até onde vai o 100x, e por quê

- **100x no juiz = US$ 0,000136 por Cartão.** Com 4 finalistas só chegam o `gpt-6-luna` Batch (fora do Envio), o GLM-4.6V-FlashX se a foto custar ~344 tokens e, quase, o `qwen4` por terceiro. Sem Batch e com fornecedor grande, o realista é **35x–70x**.
- **O que sobra já não é a foto.** 4 miniaturas dão ~1.000 tokens; a instrução e as legendas, ~660; a resposta, ~150, que custa 4x a 10x a entrada. Para descer mais: instrução menor, resposta só com a vencedora, menos finalistas.
- **O alvo do mapa é o Cartão inteiro a ~US$ 0,0003.** O juiz mais barato com 4 finalistas come 40% a 100% disso. Então o juiz pago precisa ser chamado só quando o filtro tem dúvida, ou ser grátis (GLM-4.6V-Flash; o Gemini grátis usa os dados e não serve no EEE). O preço em qualidade é a pergunta do #1041 e do #1043.

## Recomendação: lista curta para o #1043

Teto para o #1042: todos os pagos abaixo, em 100 Cartões, custam ~US$ 2,0 (24 fotos) ou ~US$ 0,7 (8), quase tudo no controle.

| Candidato | Por quê | Configuração | 100 Cartões (24 / 8) |
|---|---|---|---|
| `gpt-4.1-mini` (controle) | o de hoje | foto cheia | US$ 1,36 / 0,47 |
| `gpt-6-luna` | substituto oficial; mesma chave e adaptador | miniatura, `low`, `reasoning_effort: none` | US$ 0,10 / 0,04 |
| `gemini-2.5-flash-lite` | o produto já tem chave do Gemini (Minerar de uma foto); endpoint compatível com OpenAI | 384×288; conferir o acesso | US$ 0,10 / 0,04 |
| `claude-haiku-5-5` | não guarda por padrão | 400×300 | US$ 0,09 / 0,03 |
| `seed-2-0-mini` | o mais barato com regra publicada | `detail: low` | US$ 0,08 / 0,03 |
| `GLM-4.6V-FlashX` e `-Flash` | o mais barato e o único grátis; tokens medidos pelo `usage` | miniatura | ≤ US$ 0,16 / 0,05; Flash US$ 0 |
| `qwen3.8-flash` (opcional) | não treina, ZDR | miniatura | US$ 0,11 / 0,04 |
| filtro de dados; SigLIP 2 | grátis | top 8 e top 4 antes dos juízes | US$ 0 |

**Fora da lista:** DeepSeek (dados na China, raciocínio ligado por padrão); MiniMax e Kimi; StepFun e `gemini-3.1-flash-lite` (mais caros); Mistral (no máximo 8 imagens por pedido; volta se o juiz vir só 8); embeddings por API (mais caros).

## O que mudaria a resposta

- **O `gpt-6-luna` cobrar a imagem diferente do `gpt-5.6-luna`.** A regra não está publicada nem na calculadora.
- **O #1043 mostrar que o filtro perde a foto que o juiz de hoje escolheria.** Aí a conta volta à coluna de 24 fotos (10x–20x).
- **A IA do produto rodar num serviço nosso** (#1046). SigLIP e Gemma 4 rodam lá, e a chave deixa de ser da pessoa (ADR 0013).
- **A foto poder chegar ao Cartão depois do Envio.** Aí o Batch serve.

## O que ficou sem conferir

- A regra de imagem do `gpt-6-luna`.
- Se o `gpt-6-luna` aceita `temperature`, `max_tokens` e `json_object` em Chat Completions, como o `openai_http` manda.
- A regra de tokens e o limite de imagens do GLM-4.6V e o limite do Flash grátis; os tokens por imagem nos terceiros; os ~179 do DeepSeek (proporção minha).
- Se o Gemini 2.5 Flash-Lite pensa por padrão; o preço da Jina e da API do Clipstral; o padrão de treino da Mistral.
- Os outros hosts de modelos abertos (Together, Fireworks, DeepInfra, Groq) fora do OpenRouter.
- O tamanho real das fotos de hoje: os 1.245 tokens supõem 1024×768; a #1037 mediu 183 fotos.
- Se o adaptador Qt já reduz imagens.

## Para o mapa (#1035)

**Tickets que esta pesquisa mostra** (não criados):

1. **Tirar o juiz do `gpt-4.1-mini` antes de 14/01/2027.** É urgente: o `gpt-4o-mini` sai no mesmo dia, e `modelos_da_ia.json` tem `saida: null`.
2. **Mandar a miniatura ao juiz** (`thumbnail` antes de `url`, ou reduzir no adaptador Qt). Dá 2x já no modelo de hoje.
3. **Resposta curta do juiz:** só a vencedora.
4. **Filtro de dados do Openverse antes do juiz.**
5. **Adaptador compatível com Chat Completions** em `provedores.ADAPTADORES` (Gemini, Z.ai, BytePlus, Alibaba, OpenRouter: outra base e outra chave). Toca os ADRs 0012, 0013 e 0047.

**`## Not yet specified` fica mais específico:**

- **"Pipeline final do Cartão barato":** miniatura; 4 a 8 finalistas depois de um filtro grátis; juiz pago pulável.
- **"Outros fornecedores dentro do motor":** um adaptador compatível com OpenAI cobre quase todos; só o Haiku pede Messages.

## Fontes

Todas lidas em 2026-12-10.

- **OpenAI:** [preços](https://developers.openai.com/api/docs/pricing), [visão](https://developers.openai.com/api/docs/guides/images-vision), [calculadora](https://developers.openai.com/api/docs/guides/image-cost-calculator), [cache](https://developers.openai.com/api/docs/guides/prompt-caching), [Batch](https://developers.openai.com/api/docs/guides/batch), [desativações](https://developers.openai.com/api/docs/deprecations), [GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna), [dados](https://developers.openai.com/api/docs/guides/your-data)
- **Google:** [preços](https://aistudio.google.com/docs/pricing), [imagens](https://aistudio.google.com/docs/image-understanding), [`media_resolution`](https://aistudio.google.com/docs/media-resolution), [OpenAI](https://aistudio.google.com/docs/openai), [desativações](https://aistudio.google.com/docs/deprecations), [termos](https://ai.google.dev/gemini-api/terms), [Vertex](https://cloud.google.com/vertex-ai/generative-ai/pricing)
- **Anthropic:** [preços](https://platform.claude.com/docs/en/about-claude/pricing), [visão](https://platform.claude.com/docs/en/build-with-claude/vision), [retenção](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- **Mistral:** [preços](https://docs.mistral.ai/llms/inference/pricing/llms.txt), [visão](https://docs.mistral.ai/llms/inference/conversations/vision/llms.txt), [Clipstral](https://docs.mistral.ai/llms/models/mistral-multimodal-embed/llms.txt), [ZDR](https://docs.mistral.ai/llms/admin/monitor-comply/zero-data-retention/llms.txt)
- **Alibaba:** [modelos](https://www.alibabacloud.com/help/en/model-studio/models), [preços](https://www.alibabacloud.com/help/en/model-studio/model-pricing), [visão](https://www.alibabacloud.com/help/en/model-studio/vision), [regiões](https://www.alibabacloud.com/help/en/model-studio/regions), [privacidade](https://www.alibabacloud.com/help/en/model-studio/privacy-notice), [retenção](https://www.alibabacloud.com/help/en/model-studio/data-retention-policy)
- **Z.ai:** [preços](https://docs.z.ai/guides/overview/pricing), [GLM-4.6V](https://docs.z.ai/guides/vlm/glm-4.6v), [Chat Completion](https://docs.z.ai/api-reference/llm/chat-completion), [termos](https://docs.z.ai/legal-agreement/terms-of-use), [privacidade](https://docs.z.ai/legal-agreement/privacy-policy)
- **BytePlus:** [preços](https://docs.byteplus.com/en/docs/modelark/model-pricing), [imagens](https://docs.byteplus.com/en/docs/ModelArk/image-understanding), [regiões](https://docs.byteplus.com/en/docs/ModelArk/region-availability), [dados](https://docs.byteplus.com/en/docs/ModelArk/BytePlus_ModelArk_Data_Processing)
- **DeepSeek:** [preços](https://api-docs.deepseek.com/quick_start/pricing/), [visão](https://api-docs.deepseek.com/guides/vision/), [privacidade](https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html), [termos](https://cdn.deepseek.com/policies/en-US/deepseek-open-platform-terms-of-service.html)
- **MiniMax:** [preços](https://platform.minimax.io/docs/pricing/overview), [modelos](https://platform.minimax.io/docs/guides/models-intro), [termos](https://platform.minimax.io/protocol/terms-of-service)
- **Kimi:** [preços](https://platform.kimi.ai/docs/pricing/chat).
- **StepFun:** [preços](https://platform.stepfun.ai/docs/en/guides/pricing/details), [termos](https://platform.stepfun.ai/docs/en/agreement/userservice), [dados](https://platform.stepfun.ai/docs/en/agreement/dataprocess)
- **OpenRouter:** [modelos (API)](https://openrouter.ai/api/v1/models) e `/models/<id>/endpoints`, [FAQ e taxas](https://openrouter.ai/docs/faq), [provedores](https://openrouter.ai/docs/guides/routing/provider-selection)
- **Cloudflare:** [preços do Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/), [Gemma 4](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/)
- **Embeddings:** [Voyage](https://docs.voyageai.com/docs/pricing), [Jina](https://jina.ai/embeddings/), [SigLIP 2](https://huggingface.co/google/siglip2-base-patch16-224) ([ONNX](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX)), [CLIP B/32](https://huggingface.co/Xenova/clip-vit-base-patch32), [MobileCLIP S0](https://huggingface.co/Xenova/mobileclip_s0), [MobileCLIP2](https://huggingface.co/apple/MobileCLIP2-S0)
- **Openverse:** [esquema](https://api.openverse.org/v1/schema/), [miniatura](https://github.com/WordPress/openverse/blob/main/api/conf/settings/thumbnails.py).
- **No repo:** `engine/image_judge.py`, `image_pipeline.py`, `google_images.py`, `provedores.py`; `complemento/modelos_da_ia.json`.
