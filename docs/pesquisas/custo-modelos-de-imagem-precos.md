# Imagem do Cartão: preço e tempo de cada modelo

Parte da pesquisa do ticket #1039 ([índice](custo-modelos-de-imagem.md)). Os colchetes [Fn] apontam para as [fontes](custo-modelos-de-imagem-fontes.md), todas lidas em 2026-12-10.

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
| **FLUX.1 [schnell]** (Apache-2.0) | 0,003/MP | 0,003 | 0,002 (4 passos) [F41] | **0,00063** (4 passos) | 0,0014 | 0,0005 × passos (0,002 com 4) | — |
| **Z-Image-Turbo** (Apache-2.0, Alibaba Tongyi) | 0,005/MP | 0,005 (≤1 MP) · 0,0025 (≤0,5 MP) | 0,0023 (8 passos) · 0,0015 (TwinFlow, 4 passos) [F41] | — | 0,005 | — | — |
| FLUX 3 Image Klein (FLUX Kommunity) | 0,009 (1K) | — | **0,0024** (16 passos) [F41] | — | — | — | — |
| Qwen-Image / -2512 (Apache-2.0, Alibaba) | 0,02/MP | 0,025 | 0,0119 (20 passos; o -2512, 0,01196) [F41] | — | 0,02 | — | 0,0058+ |
| ERNIE-Image-Turbo (Apache-2.0, Baidu) | 0,01/MP | — | 0,0045 (8 passos) [F41] | — | — | — | — |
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
- **Runware:** o preço depende do tamanho e dos passos. A lista geral [F17] mostra só uma configuração por modelo (às vezes 512²); os preços em 1024² da tabela vêm da página de cada modelo [F41]. Em 1024², o Z-Image-Turbo de 8 passos custa quase o dobro da versão TwinFlow de 4 passos, e o Qwen-Image custa 2,6x o de 512².
- **Together:** cobra por MP × (passos ÷ passos padrão), e menos passos não baixa o preço [F16].

## Tempo de geração

Quase ninguém publica latência por imagem. Os números abaixo **não são benchmark**: o benchmark mede o tempo de cada modelo nas mesmas condições.

- Fabricantes [F25]: FLUX.2 klein 4B "as low as under a second" (cerca de 13 GB de VRAM); Z-Image-Turbo "sub-second" numa H800, 8 passos, cabe em 16 GB.
- Exemplo na página do Replicate [F13]: FLUX.2 klein 4B 0,5 s; schnell 0,8 s; P-Image 1,3 s; Z-Image-Turbo 1,4 s; Qwen-Image 3,5 s; Ideogram v3 Turbo 6,1 s; Seedream 4 14,4 s; HunyuanImage-3.0 27,6 s.
- Runware [F17]: FLUX 3 Image Klein em 4 s e 9 s, com imagens de referência.
- Exemplos de 1024² publicados na página de cada modelo da Runware [F41] (uma geração de exemplo, não média): TwinFlow Z-Image-Turbo 1,9 s; FLUX.2 klein 4B 2,5 s; FLUX 3 Image Klein 3,0 s; FLUX.1 schnell 3,6 s; Z-Image-Turbo de 8 passos 4,3 s; Qwen-Image 8,3 s; ERNIE-Image-Turbo 22 s.
- Recraft [F51]: o V4.1 Flash V2 leva "about 1.1 seconds".
- OpenAI [F2]: "Complex prompts may take up to 2 minutes".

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
