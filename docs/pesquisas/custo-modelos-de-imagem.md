# Imagem do Cartão: modelos muito baratos e bons, inclusive chineses

Pesquisa do ticket #1039, do mapa "PerpetualMiner agêntico e Cartão 100x mais barato" (#1035). A pergunta: que modelos ilustram um Termo num Cartão (cena simples, sem texto na imagem, até 1024 px) por uma fração dos cerca de US$ 0,013 que o motor estima hoje, e quanto custam 50 imagens de cada um num benchmark.

Hoje: 2026-12-10. **Todo preço, limite e trecho de licença foi lido hoje** na página oficial indicada entre colchetes ([Fontes](#fontes)). Nada foi gerado, nenhuma conta foi criada e nenhuma API paga foi chamada. Câmbio do BCE de 2026-12-10 [F35]: US$ 1 = R$ 5,71, e ¥ 1 = US$ 0,150.

## Resposta curta

1. **Existe imagem a 1/10 do preço de hoje (US$ 0,01317 estimado [F1]), e é de modelo aberto:** FLUX.2 [klein] 4B (Apache-2.0) a US$ 0,0011 por imagem 1024² na Runware [F17] e 0,00115 na Cloudflare [F18]; FLUX.1 [schnell] a 0,0006–0,002 [F18][F14][F15]; Z-Image-Turbo (Tongyi-MAI, da Alibaba, Apache-2.0) a 0,0015–0,005 [F17][F12][F13].
2. **Os chineses fechados não barateiam nada:** Seedream [F8], Qwen-Image 2.x/3.0 e Wan [F9], Hy-Image [F10] e Kling [F11] custam US$ 0,014 a 0,04 na API oficial. Isso fica no nível do `medium` da OpenAI. O ganho chinês vem dos **pesos abertos** (Z-Image-Turbo, Qwen-Image, ERNIE-Image-Turbo, Kolors) servidos por terceiros.
3. **O passo mais barato não precisa de fornecedor novo.** O motor não manda `quality`, então vale o padrão `auto` e o modelo escolhe [F2]. `low` custa US$ 0,00588 em 1024² e 0,00321 em 1024×640; `high` custa 0,05268, 4x a estimativa de `medium` [F1]. Isso pode explicar a desconfiança do dono de que a imagem sai mais cara "pelo menos às vezes" (#1035).
4. **GPU alugada só compensa em lote.** A RunPod cobra o *cold start* (carregar o modelo na GPU) [F20]. Para gerar "quase nunca", uma API por imagem a US$ 0,001 sai mais barata e dá menos trabalho.
5. **A conta dos 100x:** mesmo a US$ 0,001, gerar imagem em todo Cartão estoura a meta de US$ 0,0003 por Cartão inteiro (#1035) em 3x. Gerando em 1 de cada 10 Cartões, a imagem pesa cerca de US$ 0,0001 por Cartão. A meta depende da busca de foto, não só do modelo.
6. **A shortlist tem 7 modelos** ([abaixo](#shortlist-para-o-benchmark-e-custo-de-50-imagens)). As 50 imagens de cada um somam cerca de **US$ 1,70 (R$ 9,70)**.

## O que o motor faz hoje

`engine/config.json` pede `gpt-image-2.5-flare` em `1024x1024`, e `engine/openai_http.py` (`imagem`) manda só `model`, `prompt`, `n` e `size` (lido em `origin/main`). Sem `quality`, Flare usa `auto`; sem `complexity`, usa `high` [F2]. Não achei se `complexity` muda o preço. O US$ 0,01317 de `engine/precos.json` supõe `medium`. A resposta traz `usage` com os tokens reais [F2].

## Preço por imagem: fornecedores com modelo próprio

Preço da API do dono do modelo, para uma imagem de cerca de 1 MP (1024×1024), salvo nota.

| Modelo (fornecedor) | US$ por imagem | Nota |
|---|---|---|
| **GPT-Image-2.5 Flare `low`** (OpenAI) [F1] | **0,00588** (1024²) · **0,00321** (1024×640) | 1024×640 é o menor tamanho aceito: mínimo de 655.360 pixels [F1]. Batch paga metade |
| GPT-Image-2.5 Flare `medium` / `high` [F1] | 0,01317 / 0,05268 | `medium` é a estimativa de hoje do motor |
| GPT-Image-2.6 `low` [F1] | 0,02472 | mais caro que o 2.5 |
| Nano Banana 3 e 2.1 (Google) [F5] | 0,0336 (1K) · 0,0168 em Batch | sem camada grátis para imagem. O Imagen 4 saiu da Gemini API em 2026-08-17 [F6] |
| Nano Banana 2 Lite (Google) [F5] | 0,0336 · 0,0168 em Batch | |
| FLUX 3 Image Klein (BFL) [F3] | 0,008 (768²) · 0,009 (1K) | pesos abertos de 5,6B [F4] |
| FLUX.2 [klein] 4B / 9B (BFL) [F3] | 0,014 / 0,015 | na própria BFL é 10x o preço da Runware (próxima tabela) |
| FLUX 3.1 Image Fast (BFL) [F3] | 0,015 (promo de 0,0075 até 17/dez) | |
| **Recraft V4.1 Flash V2** [F21] | **0,007** | o mais barato entre os fechados |
| **Ideogram 4.6 Very Low 1K** [F22] | **0,008** | |
| P-Image-Ideogram very low (Runware) [F17] | 0,003 | |
| Stable Image Core / SD 3.5 Flash (Stability) [F23] | 0,03 / 0,025 | 1 crédito = US$ 0,01. SDXL "a partir de" 0,009 |
| Seedream 5.0 Flash / 5.5 (ByteDance, BytePlus ModelArk) [F8] | 0,018 / 0,020 (≤1,5K) | Seedream 4.0: 0,03 |
| z-image-turbo (Alibaba Model Studio) [F9] | 0,015 Singapura · 0,01434 Pequim | o dobro com `prompt_extend=true`. 100 imagens grátis, só em Singapura |
| qwen-image-2.1-turbo / qwen-image-3.0 (Alibaba) [F9] | 0,016 / 0,03 no escopo International · 0,0141 / 0,0248 no escopo Global | |
| wan2.2-t2i-flash / wan2.6-t2i (Alibaba, Singapura) [F9] | 0,025 / 0,03 | |
| Hy-Image-3.5-preview (Tencent TokenHub) [F10] | ¥ 0,15 ≈ 0,0225 | por token: 15.000 tokens a ¥ 10 por 1M |
| Kling Image 4.0 (Kuaishou) [F11] | 16 unidades (2K), a cerca de 0,0038 a unidade ≈ 0,06 | Kling IMAGE 3.0/O3: 0,028 na Runware [F17] |
| GLM-Image / CogView-4 (Z.ai, da Zhipu) [F24] | 0,015 / 0,01 | o CogView-4 está em "Other Pricing" |
| MiniMax Image-01 (fal) [F12] | 0,01 | |

## Preço por imagem: modelos abertos servidos por terceiros

US$ por imagem de 1024×1024, salvo nota. "MP" é megapixel; em 1024² é 1 MP.

| Modelo (licença dos pesos [F25]) | fal [F12] | Replicate [F13] | Runware [F17] | Cloudflare [F18] | SiliconFlow [F14] | DeepInfra [F15] | Together [F16] |
|---|---|---|---|---|---|---|---|
| **FLUX.2 [klein] 4B** (Apache-2.0) | 0,005/MP | 0,001 (US$ 1 por mil MP) | **0,0011** (4 passos) | **0,00115** (4 tiles × 0,000287) | — | 0,014 | — |
| FLUX.2 [klein] 9B (licença não comercial) | 0,006/MP | — | 0,00143 (4 passos) | 0,015 | — | 0,015 | — |
| **FLUX.1 [schnell]** (Apache-2.0) | 0,003/MP | 0,003 | 0,001 (512², 4 passos) | **0,00063** (4 passos) | 0,0014 | 0,0005 × passos (0,002 com 4) | — |
| **Z-Image-Turbo** (Apache-2.0, Alibaba Tongyi) | 0,005/MP | 0,005 (≤1 MP) · 0,0025 (≤0,5 MP) | 0,0012 (512², 8 passos) · 0,0015 (TwinFlow, 1024², 4 passos) | — | 0,005 | — | — |
| FLUX 3 Image Klein (FLUX Kommunity) | 0,009 (1K) | — | 0,0012 (512², 16 passos) | — | — | — | — |
| Qwen-Image / -2512 (Apache-2.0, Alibaba) | 0,02/MP | 0,025 | 0,0045 (512², 20 passos) | — | 0,02 | — | 0,0058+ |
| ERNIE-Image-Turbo (Apache-2.0, Baidu) | 0,01/MP | — | 0,0015 (512², 8 passos) | — | — | — | — |
| Sana Sprint 1.6B (Apache-2.0, NVIDIA) | 0,0025/MP | — | — | — | — | — | — |
| Wan 2.2 5B (Apache-2.0, Alibaba) | 0,016 | — | — | — | — | — | — |
| Kolors (Apache-2.0, Kuaishou) | — | — | — | — | **grátis** no siliconflow.cn [F19] | — | — |
| HunyuanImage-3.0 (Tencent Community, 80B MoE) | 0,10/MP | 0,08 | — | — | — | — | — |
| PrunaAI P-Image (fechado) | — | 0,005 | 0,0044 (1K) | — | — | 0,005 | — |

Notas:

- **Cloudflare Workers AI:** cobra US$ 0,011 por mil *neurons* e dá **10.000 neurons por dia grátis** [F18].
  - Uma imagem 1024² gasta cerca de 104 neurons no FLUX.2 klein 4B e cerca de 58 no FLUX.1 schnell com 4 passos.
  - Isso dá **cerca de 96 e 173 imagens grátis por dia**. É mais do que o uso de "quase nunca gerar".
  - O schnell na Cloudflare aceita no máximo 8 passos [F26].
- **Runware:** os preços da Runware dependem do tamanho e dos passos indicados na própria lista. Onde a lista só mostra 512², o preço em 1024² precisa ser conferido antes do benchmark.
- **Together:** cobra por MP × (passos ÷ passos padrão), e menos passos não baixa o preço [F16].

## Tempo de geração

Quase ninguém publica latência por imagem. Os números abaixo **não são benchmark**: o benchmark mede o tempo de cada modelo nas mesmas condições.

- Fabricantes [F25]: FLUX.2 klein 4B "as low as under a second" (cerca de 13 GB de VRAM); Z-Image-Turbo "sub-second" numa H800, 8 passos, cabe em 16 GB.
- Exemplo na página do Replicate [F13]: FLUX.2 klein 4B 0,5 s; schnell 0,8 s; P-Image 1,3 s; Z-Image-Turbo 1,4 s; Qwen-Image 3,5 s; Ideogram v3 Turbo 6,1 s; Seedream 4 14,4 s; HunyuanImage-3.0 27,6 s.
- Runware [F17]: FLUX 3 Image Klein em 4 s e 9 s, com imagens de referência.
- OpenAI [F2]: "Complex prompts may take up to 2 minutes".

## Licença da imagem gerada

- **OpenAI:** "Customer … owns all Output" [F27].
- **Google (Gemini API):** "Google won't claim ownership over that content" [F28]. Toda imagem sai com marca d'água SynthID [F7].
- **Recraft:** "You own the images you create with the API and can use them commercially, except to train AI models" [F21].
- **Tencent (Hunyuan, API):** "您有权自主处理您使用腾讯混元生图服务生成的图像", isto é, o cliente pode dispor da imagem gerada. O cliente deve marcar a imagem como gerada por IA, e o serviço já põe um selo por padrão [F10b].
- **fal:** marca os modelos da shortlist como `license_type: commercial` [F12]. Os termos da fal não dão garantia de originalidade sobre o "Output Content" [F29].
- **Pesos abertos rodados por quem gera** [F25]:
  - FLUX.2 klein 4B, FLUX.1 schnell, Z-Image-Turbo, Qwen-Image, Kolors, ERNIE-Image e CogView4 são **Apache-2.0**.
  - GLM-Image e HiDream são **MIT**.
  - Com essas licenças, a imagem é de quem gera.
- **Pesos com restrição** [F25][F30][F31]:
  - **FLUX.2 klein 9B** tem licença não comercial no Hugging Face [F25].
  - **FLUX 3 Image Klein** sai sob a FLUX Kommunity License, que é fechada a quem não aceitou os termos. Para rodá-lo em produção própria, a BFL vende a licença Builder: 10 mil imagens por mês, um domínio, "Not meant for client use or downstream applications" [F30]. O preço não aparece na página. Pela API da BFL ou de terceiros, isso não se aplica.
  - **HunyuanImage-3.0** sai sob a Tencent Hunyuan Community License, que "does not apply in the European Union, United Kingdom and South Korea" [F31].
- **Não conferi:**
  - os termos de saída de BytePlus (Seedream), Alibaba, Ideogram, Stability, Runware e Cloudflare;
  - a página de termos da BytePlus, que redirecionou para os termos do site.

## Onde chamar e restrição de região

- **OpenAI e Gemini API:** o Brasil está na lista de países atendidos das duas [F32][F33].
- **Alibaba Model Studio:**
  - O z-image-turbo só existe em Singapura e Pequim [F9][F34]. O Wan também roda em Frankfurt e na Virgínia [F9].
  - A cota grátis vale "only in the Singapore region" [F9].
  - A URL da imagem vale 24 horas [F34].
- **BFL:** tem endpoint global, UE (`api.eu.bfl.ai`) e EUA (`api.us.bfl.ai`). A imagem expira em 10 minutos [F36].
- **Tencent:** o Hunyuan está migrando para o TokenHub, que pede conta com verificação de identidade [F10c]. É a plataforma da China (`cloud.tencent.com`).
- **SiliconFlow:** o Kolors grátis está na plataforma chinesa (`siliconflow.cn`) [F19]. A internacional (`siliconflow.com`) tem schnell, Z-Image e Qwen-Image [F14].
- **Formato OpenAI:** Together e SiliconFlow expõem `POST /v1/images/generations` [F37][F38]. O motor já aceita outra `base` na credencial (`engine/openai_http.py`), então talvez chame esses fornecedores sem adaptador novo. **Não provei.**
- **fal, Replicate e Runware:** não achei restrição de país nas páginas lidas.

## Filtro de conteúdo

Importa porque um Termo pode ser palavrão ou gíria, e um filtro pode recusar o Cartão.

- **OpenAI:**
  - Filtra o prompt e a imagem.
  - O parâmetro `moderation` aceita `auto` (padrão) ou `low` ("less restrictive").
  - A recusa volta como `moderation_blocked`, com o estágio (`input` ou saída) [F2].
- **Google:** marca d'água SynthID em toda imagem [F7]. Não li os limites do filtro de segurança.
- **fal:**
  - `enable_safety_checker` vem ligado por padrão no Z-Image-Turbo, no FLUX.2 klein 4B e no FLUX 3 Klein.
  - Nos dois primeiros, "Disabling it requires account authorization" [F39].
- **BytePlus (Seedream):**
  - Imagem barrada pela moderação não é cobrada [F8].
  - `watermark` vem `true` por padrão e pode ser desligado [F40].
- **Alibaba:** pedido que falha não é cobrado [F9].
- **Tencent:** moderação de texto e imagem sempre ligada, com erros `OperationDenied.TextIllegalDetected` e `FailedOperation.GenerateImageFailed` [F10b].
- **GPU alugada:** nenhum filtro além do que o motor puser.

## Custo em GPU alugada (RunPod)

Preços da RunPod por hora [F19b]: pod RTX A5000 24 GB US$ 0,27, RTX 3090 0,50, L4 0,69, RTX 4090 0,89, H100 PCIe 2,89; serverless 24 GB (L4, A5000, 3090) 0,75, 4090 PRO 1,34, 48 GB (A6000, A40) 1,22.

A RunPod cobra por segundo, "from when a worker starts until it fully stops". Isso **inclui o cold start**, "while the handler loads a model into GPU memory", e a espera depois do último pedido (5 s por padrão) [F20].

Estimativa, **com tempo suposto e não medido**:

- **Hipótese:** 2 s por imagem 1024² do FLUX.2 klein 4B ou do Z-Image-Turbo numa GPU de 24 GB. Os dois cabem: cerca de 13 GB e 16 GB [F25]. O fabricante promete menos de 1 s em GPU de datacenter.
- **Serverless de 24 GB:** 2 s × US$ 0,75/h ≈ US$ 0,0004 por imagem, mais US$ 0,0125 por cold start de 60 s.
  - Uma imagem sozinha custa cerca de US$ 0,013, o preço de hoje.
  - Num lote de 50, fica perto de US$ 0,0007 por imagem.
- **Pod A5000:** US$ 0,27/h dá US$ 0,00015 por imagem enquanto o pod está ligado, mas cobra o tempo parado.

Conclusão: para gerar "quase nunca", uma API por imagem (Runware ou Cloudflare, cerca de US$ 0,001, com a Cloudflare grátis até cerca de 96 por dia) vence a GPU alugada. A GPU só ganha com lote grande e constante, ou se o produto quiser controlar o filtro.

## Shortlist para o benchmark e custo de 50 imagens

Critério: o modelo custa uma fração de US$ 0,013, os pesos permitem uso comercial, ou é a referência de hoje. Preço de uma imagem 1024² no fornecedor mais barato lido, com o preço oficial ao lado.

| # | Modelo | Por quê | Onde (mais barato) | US$ por imagem | 50 imagens |
|---|---|---|---|---|---|
| 1 | **FLUX.2 [klein] 4B** | o mais barato bom, Apache-2.0 | Runware [F17] / Cloudflare [F18] | 0,0011 | **US$ 0,06 (R$ 0,31)**; na Cloudflare, dentro do grátis do dia |
| 2 | **Z-Image-Turbo** (chinês, Alibaba Tongyi) | aberto chinês, Apache-2.0, 8 passos | Runware TwinFlow 4 passos [F17]; fal/Replicate a 0,005 [F12][F13] | 0,0015 | **US$ 0,08 (R$ 0,43)**; 0,25 na fal |
| 3 | **FLUX.1 [schnell]** | piso de preço (2024), linha de base | Cloudflare [F18] / SiliconFlow [F14] | 0,00063 / 0,0014 | **US$ 0,03 a 0,07 (R$ 0,18 a 0,40)** |
| 4 | **FLUX 3 Image Klein** | a geração nova da BFL, barata na API | BFL [F3] / fal [F12] | 0,009 | **US$ 0,45 (R$ 2,57)** |
| 5 | **Recraft V4.1 Flash V2** | o fechado mais barato, com uso comercial escrito | Recraft [F21] | 0,007 | **US$ 0,35 (R$ 2,00)** |
| 6 | **Ideogram 4.6 Very Low 1K** | fechado barato de outra casa | Ideogram [F22] | 0,008 | **US$ 0,40 (R$ 2,28)** |
| 7 | **GPT-Image-2.5 Flare `low`** (controle) | a mesma chave e o mesmo código de hoje, só com `quality: "low"` | OpenAI [F1] | 0,00588 (1024²) / 0,00321 (1024×640) | **US$ 0,29 (R$ 1,68)** ou **US$ 0,16 (R$ 0,92)** |

**Total das 7: cerca de US$ 1,70 (R$ 9,70).**

Dois extras, se o benchmark quiser mais chineses:

- Qwen-Image na Together, US$ 0,0058+ cada [F16]: 50 por cerca de US$ 0,29.
- Seedream 5.0 Flash na BytePlus, US$ 0,018 [F8]: 50 por US$ 0,90.

Ficaram de fora por preço ou licença: Nano Banana (US$ 0,0336), Qwen-Image 2.x e 3 hospedados (0,014 a 0,04), Wan (0,025 a 0,03), Hy-Image (cerca de 0,0225), Kling (0,028+), Stability (0,025+), HunyuanImage-3.0 (0,08, território restrito) e FLUX.2 klein 9B (pesos não comerciais).

## O que isto revela para o mapa

- **Ticket novo provável:** "Motor: mandar `quality` (e `size`) na imagem e gravar o `usage` real". Hoje o motor deixa a OpenAI escolher a qualidade (`auto`).
  - Mandar `low` corta de 55% (contra `medium`) a 89% (contra `high`) sem fornecedor novo.
  - Gravar o `usage` real responde à desconfiança do dono sobre o custo.
  - Pode caber no ticket que já mede o custo real (#1035, "um ticket mede").
- **"O pipeline final do Cartão barato"** (Not yet specified) fica mais específico em dois pontos:
  - a geração tem candidatos a cerca de US$ 0,001;
  - a meta de US$ 0,0003 só fecha se a geração for rara, cerca de 1 em 10 Cartões ou menos.
- **"Outros fornecedores dentro do motor"** (Not yet specified) fica mais específico:
  - Together e SiliconFlow falam o formato `/v1/images/generations` da OpenAI, e o motor já aceita outra `base`. Talvez nem precise de adaptador novo para eles, mas falta provar.
  - fal, Runware e Cloudflare têm API própria: precisam de adaptador.
  - A shortlist acima é a lista de candidatos do benchmark de imagem.

## O que não conferi

- O preço em 1024² de quem só lista 512² (Runware: Z-Image-Turbo de 8 passos, FLUX 3 Klein, Qwen-Image, ERNIE).
- O preço da licença Builder da BFL.
- Os termos de saída de BytePlus, Alibaba, Ideogram, Stability, Runware e Cloudflare.
- O filtro da BFL, da Recraft e da Ideogram.
- Se `complexity` muda o preço da OpenAI, e que qualidade o `auto` escolhe para os prompts do motor.
- A qualidade de qualquer modelo: nada foi gerado.

## Fontes

Todas lidas em 2026-12-10.

- F1: calculadora em https://developers.openai.com/api/docs/guides/image-generation
- F2: o mesmo guia em `.md` (qualidade `auto`, `complexity`, `moderation`, latência, `usage`)
- F3: https://bfl.ai/pricing
- F4: https://docs.bfl.ml/flux_3/flux3_image_klein.md
- F5: https://ai.google.dev/gemini-api/docs/pricing
- F6: https://ai.google.dev/gemini-api/docs/deprecations
- F7: https://ai.google.dev/gemini-api/docs/image-generation
- F8: https://docs.byteplus.com/en/docs/ModelArk/1544106
- F9: https://www.alibabacloud.com/help/en/model-studio/model-pricing (abas Singapura e Pequim)
- F10: https://cloud.tencent.com/document/product/1823/130055
- F10b: https://cloud.tencent.com/document/product/1668/86251
- F10c: https://cloud.tencent.com/document/product/1668/87020
- F11: https://kling.ai/dev/pricing (aba Image API)
- F12: páginas de modelo em https://fal.ai/models (`publicEndpointBilling`, `license_type`)
- F13: páginas dos modelos em https://replicate.com e https://replicate.com/pricing
- F14: https://www.siliconflow.com/pricing e https://www.siliconflow.com/models?types=text-to-image
- F15: https://deepinfra.com/models/text-to-image
- F16: https://docs.together.ai/docs/serverless-models.md
- F17: https://runware.ai/pricing (filtro Image, 4 páginas) e https://runware.ai/models/bfl-flux-3-image-klein
- F18: https://developers.cloudflare.com/workers-ai/platform/pricing/
- F19: https://www.siliconflow.cn/pricing
- F19b: https://www.runpod.io/pricing
- F20: https://docs.runpod.io/serverless/pricing.md
- F21: https://www.recraft.ai/docs/api-reference/pricing
- F22: https://ideogram.ai/features/api-pricing
- F23: https://docs.stability.ai/pricing
- F24: https://docs.z.ai/guides/overview/pricing.md
- F25: Hugging Face, API (`cardData.license`) e README de cada modelo citado
- F26: https://developers.cloudflare.com/workers-ai/models/flux-1-schnell/
- F27: https://openai.com/policies/services-agreement/ (§4.1)
- F28: https://ai.google.dev/gemini-api/terms
- F29: https://fal.ai/terms
- F30: https://bfl.ai/licensing
- F31: https://huggingface.co/tencent/HunyuanImage-3.0/blob/main/LICENSE
- F32: https://developers.openai.com/api/docs/supported-countries.md
- F33: https://ai.google.dev/gemini-api/docs/available-regions
- F34: https://www.alibabacloud.com/help/en/model-studio/z-image-api-reference
- F35: https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml
- F36: https://docs.bfl.ml/api_integration/integration_guidelines.md
- F37: https://docs.together.ai/reference/post-images-generations.md
- F38: https://docs.siliconflow.com/en/api-reference/images/images-generations.md
- F39: OpenAPI da fal, https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=… (os três endpoints citados)
- F40: https://docs.byteplus.com/en/docs/ModelArk/1541523
