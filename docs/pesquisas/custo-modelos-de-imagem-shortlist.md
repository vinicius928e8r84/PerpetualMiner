# Imagem do Cartão: shortlist do benchmark e o que muda no mapa

Parte da pesquisa do ticket #1039 ([índice](custo-modelos-de-imagem.md)). Os colchetes [Fn] apontam para as [fontes](custo-modelos-de-imagem-fontes.md), todas lidas em 2026-12-10.

## Shortlist para o benchmark e custo de 50 imagens

Critério: o modelo custa uma fração de US$ 0,013, os pesos permitem uso comercial, ou é a referência de hoje. Preço de uma imagem 1024² no fornecedor mais barato lido, com o preço oficial ao lado.

| # | Modelo | Por quê | Onde (mais barato) | US$ por imagem | 50 imagens |
|---|---|---|---|---|---|
| 1 | **FLUX.2 [klein] 4B** | o mais barato bom, Apache-2.0 | Runware [F17] / Cloudflare [F18] | 0,0011 | **US$ 0,06 (R$ 0,31)**; na Cloudflare, dentro do grátis do dia |
| 2 | **Z-Image-Turbo** (chinês, Alibaba Tongyi) | aberto chinês, Apache-2.0, 8 passos | Runware TwinFlow 4 passos [F17]; fal/Replicate a 0,005 [F12][F13] | 0,0015 | **US$ 0,08 (R$ 0,43)**; 0,25 na fal |
| 3 | **FLUX.1 [schnell]** | piso de preço (2024), linha de base | Cloudflare [F18] / SiliconFlow [F14] | 0,00063 / 0,0014 | **US$ 0,03 a 0,07 (R$ 0,18 a 0,40)** |
| 4 | **FLUX 3 Image Klein** | a geração nova da BFL, barata na API | Runware [F41]; BFL [F3] e fal [F12] a 0,009 | 0,0024 | **US$ 0,12 (R$ 0,69)**; 0,45 na BFL ou na fal |
| 5 | **Recraft V4.1 Flash V2** | o fechado mais barato, com uso comercial escrito | Recraft [F21] | 0,007 | **US$ 0,35 (R$ 2,00)** |
| 6 | **Ideogram 4.6 Very Low 1K** | fechado barato de outra casa; no produto, exige a marca da Ideogram na tela [F44] | Ideogram [F22] | 0,008 | **US$ 0,40 (R$ 2,28)** |
| 7 | **GPT-Image-2.5 Flare `low`** (controle) | a mesma chave e o mesmo código de hoje, só com `quality: "low"` | OpenAI [F1] | 0,00588 (1024²) / 0,00321 (1024×640) | **US$ 0,29 (R$ 1,68)** ou **US$ 0,16 (R$ 0,92)** |

**Total das 7: cerca de US$ 1,35 (R$ 7,71)** com o FLUX 3 Image Klein na Runware; cerca de US$ 1,70 (R$ 9,70) com ele na BFL ou na fal.

No FLUX.1 schnell, a Runware cobra 0,002 em 1024² [F41], acima da Cloudflare e da SiliconFlow. No Z-Image-Turbo, o preço de 0,0015 é da versão TwinFlow de 4 passos; a de 8 passos custa 0,0023 na Runware [F41].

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
  - A Recraft também fala esse formato e aceita o pedido que o motor já manda [F51]: o candidato fechado mais barato talvez entre só com outra `base`.
  - fal, Runware e Cloudflare têm API própria: precisam de adaptador.
- **A Ideogram pede marca na tela** [F44]. Se ela ganhar o benchmark, a spec decide se aceita a marca de terceiro no Cartão e no Painel, ou se fica com o segundo colocado.
  - A shortlist acima é a lista de candidatos do benchmark de imagem.

## O que não conferi

- O preço da licença Builder da BFL: só aparece no painel da BFL, com conta (nenhuma conta foi criada). Não pesa: o Builder não cobre produto para outras pessoas.
- Que qualidade o `auto` da OpenAI escolhe para os prompts do motor: só gerando; a medição #1036 grava o `usage` real.
- Se a BFL e a Recraft cobram a imagem barrada pelo filtro, e o limite do filtro do Google.
- A qualidade de qualquer modelo: nada foi gerado.
