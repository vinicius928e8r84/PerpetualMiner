# Texto do Cartão barato: modelos, cache da instrução e instrução menor

Pesquisa da #1040, no mapa #1035. Hoje: 2026-12-10. Todo preço e limite saiu da página oficial do fornecedor (ou da página de preços do serviço de terceiros), lida hoje; fontes no fim. Preço em **US$ por 1M de tokens**, tarifa padrão. Só leitura: nenhuma conta, nenhuma API paga, nenhum dado do dono. Tokens contados com o `o200k_base` da OpenAI; outros fornecedores contam um pouco diferente.

## Resposta curta

1. **Trocar o modelo é a alavanca grande.** O `gpt-4o` cobra US$ 2,50 de entrada e US$ 10 de saída; os pequenos de hoje, de US$ 0,03 a 0,15 e de US$ 0,13 a 0,60. Corta o texto de 15x a 80x.
2. **O cache da instrução corta mais 2x, e a instrução de hoje já se qualifica** na OpenAI (GPT-5.6 em diante), Anthropic (Haiku 5.5), Qwen, DeepSeek, GLM, MiniMax e Seed. **No Gemini, não**: o mínimo é 4.096 tokens e a instrução tem de 1.350 a 2.106. Com cache, a **saída** vira cerca de 80% do custo.
3. **O Batch (50% a menos, até 24 h) não serve para o Envio que a pessoa espera na tela.** Servem o fora do pico da DeepSeek (metade, automático) e o Flex da BytePlus (cerca de metade, online).
4. **O `gpt-4o` sai do ar em 14/01/2027**; o substituto indicado pela OpenAI é o `gpt-6-luna`. A troca vai acontecer de todo jeito.
5. **Lista curta para o benchmark (#1045)** abaixo: 8 candidatos de US$ 0,0045 a 0,023 por 100 Cartões em inglês, contra US$ 0,51 a 0,76 do `gpt-4o`.

A meta do mapa é o Cartão **inteiro** perto de US$ 0,0003. Os oito deixam o texto entre US$ 0,00005 e 0,00023 por Cartão; os dois primeiros, abaixo de um terço da meta.

## O que o motor manda hoje

- **Instrução** (`engine/prompts/`, escolhida por `engine/estilos.json`): inglês de 1.942 a 2.106 tokens (8,4 a 9,1 KB; `en_iniciante` 2.050); russo de 1.350 a 1.943 (6,1 a 8,2 KB; `ru_iniciante` 1.468); `correcao_da_criacao` 137.
- **Mensagem:** 32 a 40 tokens. **Saída:** um Cartão inglês completo no formato de `en_iniciante` deu 240 tokens; o Cartão russo de `engine/test_nota_do_cartao_russo.py`, 250. A conta usa 240 e 300.
- **Como pede:** pela chave, `chat.completions` com a instrução em `system` e `temperature` 0,2 (`engine/openai_http.py:212`, `:269`); pelo plano, Responses com a instrução em `instructions` (`:189`). Modelo de fábrica `gpt-4o` (`engine/config.json:53`).
- Os Cartões do Envio saem um depois do outro, cada um num pedido, com a mesma instrução: o caso ideal para cache.
- **O motor não sabe o que veio do cache:** `TokenUsage` (`engine/cost_tracker.py:24`) só guarda modelo, entrada e saída; `engine/precos.json` não tem coluna de cache.
- **Conta do `gpt-4o`:** 2.082 de entrada e 240 de saída dão **US$ 0,0076 por Cartão** sem cache, ou US$ 0,0051 se o cache automático pegar. O mapa estima US$ 0,011; a medição é a #1036.

## O que multiplica o custo no motor

- **Repetição do inglês** (`_card_of_the_keyword`, `engine/generate_cards.py:410`): se `_validate_keyword` (`:239`) ou `_front_keeps_the_phrase` (`:255`) recusa, pede **mais uma vez**, com a instrução inteira e uns 114 tokens a mais (`:281`). No máximo dois pedidos; se o segundo falha, os dois foram pagos e não sai Cartão (`keyword_mismatch`). Com cache, a instrução da repetição sai pelo preço do cache.
- **Russo** (`_card_of_the_whole_phrase`, `:398`): não repete; o Cartão inválido é pago e descartado (`invalid_card`).
- **Correção da criação** (`complemento/correcao_da_criacao.py` → `engine/corrigir_frase.py`): um pedido por nota, até 20 por Envio (`LIMITE_POR_ENVIO`), no mesmo modelo. 137 + 36 tokens de entrada e uma frase de saída: no `gpt-4o`, cerca de US$ 0,0006 cada (até US$ 0,013 por Envio); num modelo pequeno, menos de US$ 0,0005 as 20. Fica abaixo de todo mínimo de cache.
- **A instrução é mais de 90% da entrada.** Sem cache, o custo segue o tamanho dela; com cache, pesa a saída (no `gpt-6-luna`, 83% do texto).

## Cache da instrução, por fornecedor

| Fornecedor | Mínimo | Leitura | Escrita | Dura | A instrução entra? |
|---|---|---|---|---|---|
| **OpenAI** GPT-5.6+ (`gpt-6-luna`…) | 1.024 | 0,1× (0,05× em GPT-6.1/6.2 Sol, Astra, Terra) | 1,25× (30 min, padrão); 2,5× (12 h, só Responses) | 30 min ou 12 h | **sim**, automático |
| OpenAI antes do 5.6 (`gpt-4o`, `-mini`) | "varia com os ajustes do pedido" | `gpt-4o` 1,25 (50%); `-mini` 0,075 | sem custo | `in_memory` ou `24h` | provável, sem promessa |
| **Anthropic** Haiku/Sonnet/Opus 5.5 | 512 (Haiku 4.5: 4.096) | 0,1× | 1,25× (5 min); 2× (1 h) | 5 min ou 1 h | **sim**, com `cache_control` |
| **Google** Gemini 4, 3.8 e 3.6 Flash | 4.096 | 5% (Gemini 4), 10% (Flash) | sem custo | até 24 h, sem garantia | **não** |
| Google Flash-Lite | fora da tabela | 0,01 a 0,03 | — | — | não dá para saber |
| **DeepSeek** | não diz | 0,003 contra 0,15 (98% menos) | sem custo | horas a dias | sim, do 2º ou 3º pedido em diante |
| **Qwen** (Alibaba) | 1.024 | implícito 20%; explícito 10% | explícito 125% | explícito 5 min, renova a cada acerto | **sim**; não soma com Batch |
| **GLM** (Z.ai) | não diz | 15 a 20% da entrada | armazenamento "grátis por tempo limitado" | — | provável |
| **Kimi** K3 | não diz | 10% | 5 min 1×; 1 h 2× | 5 min | provável |
| **MiniMax** | não diz | 10% | — | — | provável |
| **Seed** (BytePlus) | não diz | 20% | armazenamento 0,0083 por 1M/h; no Flex, só implícito e grátis | — | provável |

Não achei página de cache da Mistral.

**Dois cuidados da OpenAI com o motor:**
- A partir do GPT-6.2, `instructions` vai depois de `input` e é cobrado **sem cache** em todo pedido; a página manda pôr a instrução reusável numa mensagem `developer` no começo de `input`. O caminho do plano usa `instructions`; no `gpt-6-luna` a página não diz, e `developer` resolve nos dois casos.
- Antes do 5.6, o cache conta em múltiplos de 128 e a página recomenda um `prompt_cache_key` estável.

**DeepSeek:** grava o prefixo comum só depois de vê-lo repetir, então os primeiros pedidos do Envio pagam cheio (a conta conta dois).

## Batch, e o que serve para quem espera na tela

| Opção | Desconto | Prazo | Serve? |
|---|---|---|---|
| Batch da OpenAI, Anthropic, Gemini e Qwen | 50% | assíncrono, até 24 h | não |
| Batch da Kimi (k3.1-pro e k3) | paga 60% | assíncrono | não |
| OpenAI Background (`completion_window`) | `2h` 30%; `8h` 40% | horas | não |
| OpenAI Flex | 50% | síncrono, mas pode dar 429 (não cobrado) | **talvez**: está sendo desligado (fora do GPT-6.2 Astra e Sol e dos próximos modelos) |
| **DeepSeek fora do pico** | 50%, automático | imediato | **sim** |
| **BytePlus Flex** ("Online inference") | ~50% | online | **sim**, se a latência servir (não conferi) |

Pico da DeepSeek: 01h–04h e 06h–10h UTC, segunda a sexta, menos feriados chineses; em Brasília, **22h–01h e 03h–07h**. O resto do dia e o fim de semana saem pela metade.

O Batch só serviria se o produto gerasse Cartões sem a pessoa esperar (por exemplo à noite, para as Frases do dia): mudança de produto, fora desta pesquisa.

## Modelos baratos de texto

| Modelo | Onde | Entrada | Cache | Saída | Observação |
|---|---|---:|---:|---:|---|
| `gpt-4o` (hoje) | OpenAI | 2,50 | 1,25 | 10,00 | sai em 14/01/2027 |
| `gpt-4o-mini` | OpenAI | 0,15 | 0,075 | 0,60 | sai em 14/01/2027 |
| `gpt-6-luna` | OpenAI | 0,10 | 0,01 | 0,50 | escrita 0,125; raciocínio padrão `medium`, aceita `none` |
| `gpt-5-nano` | OpenAI | 0,05 | 0,005 | 0,40 | **sai em 11/12/2026** |
| Claude Haiku 5.5 | Anthropic | 0,10 | 0,01 | 0,50 | até 100K tokens no pedido |
| Gemini 2.5 Flash-Lite | Google | 0,10 | 0,01 | 0,40 | **só para quem já usou o 2.5** |
| Gemini 3.1 Flash-Lite | Google | 0,25 | 0,025 | 1,50 | sai em 07/05/2027 |
| Gemini 3.5 Flash-Lite | Google | 0,30 | 0,03 | 2,50 | |
| `deepseek-flash` (V4.1) | DeepSeek | 0,15 fora do pico (0,30 no pico) | 0,003 | 0,60 (1,20) | raciocínio ligado por padrão; desliga |
| `qwen3.7-flash` | Alibaba Intl. | 0,03 (até 32K) | 0,006 | 0,13 | com e sem raciocínio |
| `qwen3.8-flash` | Alibaba Intl. | 0,15 | — | 0,47 | 1M tokens grátis |
| GLM-4.7-FlashX | Z.ai | 0,07 | 0,01 | 0,40 | |
| GLM-5.3-Flash | Z.ai | 0,15 | 0,03 | 0,50 | **raciocínio não desliga** (saída escondida paga) |
| GLM-4.7-Flash, 4.5-Flash | Z.ai | grátis | grátis | grátis | sem garantia publicada |
| MiniMax-M3.1-Flash | MiniMax | 0,15 | 0,015 | 0,60 | API compatível com OpenAI e Anthropic |
| `seed-2-0-mini` | BytePlus | 0,10 (Flex 0,05) | 0,02 | 0,40 (Flex 0,20) | |
| kimi-k3.1-pro | Moonshot | 2,00 | 0,20 | 10,00 | caro; K2 sai em dezembro |
| Mistral Small 4 | Mistral | 0,15 | — | 0,60 | pesos abertos (Apache 2.0) |
| DeepSeek-V4-Flash-0731 | DeepInfra | 0,06 | 0,015 | 0,18 | modelo aberto |
| gemma-4-26B-A4B-it | DeepInfra | 0,07 | — | 0,34 | modelo aberto |
| gemma-4-31B-it-turbo | DeepInfra | 0,09 | 0,05 | 0,34 | modelo aberto |
| Qwen3.5 9B | Together | 0,17 | — | 0,25 | modelo aberto |

Together e DeepInfra também revendem GLM-5.3-Flash, MiniMax M3.1 Flash e Qwen3.8-Flash a preço igual ou um pouco menor que o oficial. A página do Groq servida hoje não tinha preços.

**Inglês, russo e português:** nenhuma página oficial dá nota por idioma; a escolha por Idioma sai do benchmark, com Frases dos dois Idiomas. O russo pesa mais, porque não tem segunda chance.

## Quanto custa gerar 100 Cartões

Inglês: `en_iniciante` (2.050) + 32 + 240 de saída. Russo: `ru_iniciante` (1.468) + 40 + 300. "Com cache": os 100 seguidos no mesmo Envio; o 1º escreve a instrução (com a taxa de escrita, quando há), os outros 99 a leem. Sem repetições: cada uma soma a última coluna.

| Modelo | en sem cache | **en com cache** | ru sem cache | ru com cache | 1 repetição |
|---|---:|---:|---:|---:|---:|
| `gpt-4o` (hoje) | 0,7605 | 0,5068 ¹ | 0,6770 | 0,4953 ¹ | 0,0053 |
| `gpt-4o-mini` | 0,0456 | 0,0304 ¹ | 0,0406 | 0,0297 ¹ | 0,0003 |
| `gpt-6-luna` | 0,0328 | **0,0146** | 0,0301 | 0,0170 | 0,00016 |
| Claude Haiku 5.5 | 0,0328 | **0,0146** | 0,0301 | 0,0170 | 0,00016 |
| Gemini 2.5 Flash-Lite | 0,0304 | — ² | 0,0271 | — ² | 0,00032 |
| Gemini 3.5 Flash-Lite | 0,1225 | — ² | 0,1202 | — ² | 0,00126 |
| `deepseek-flash` fora do pico | 0,0456 | **0,0161** | 0,0406 | 0,0195 | 0,00017 |
| `deepseek-flash` no pico | 0,0913 | 0,0322 | 0,0812 | 0,0389 | 0,00034 |
| `qwen3.7-flash` | 0,0094 | **0,0045** | 0,0084 | 0,0049 | 0,00005 |
| GLM-5.3-Flash ³ | 0,0432 | 0,0189 | 0,0376 | 0,0202 | 0,00020 |
| GLM-4.7-FlashX | 0,0242 | **0,0120** | 0,0226 | 0,0138 | 0,00013 |
| `seed-2-0-mini` Flex | 0,0152 | **0,0091** | 0,0135 | 0,0092 | 0,00010 |
| MiniMax-M3.1-Flash | 0,0456 | 0,0182 | 0,0406 | 0,0210 | 0,00020 |
| Mistral Small 4 | 0,0456 | — | 0,0406 | — | 0,00047 |
| Gemma 4 26B-A4B (DeepInfra) | 0,0227 | — | 0,0208 | — | 0,00024 |
| DeepSeek-V4-Flash-0731 (DeepInfra) | 0,0168 | **0,0077** | 0,0144 | 0,0079 | 0,00008 |

¹ Se o cache automático dos modelos antigos pegar. ² A instrução não chega ao mínimo do Gemini ou o mínimo não está publicado. ³ Sem o raciocínio, que não desliga e é cobrado: o custo real é maior.

## Lista curta para o benchmark (#1045)

| # | Modelo | Por que | 100 Cartões en, com cache |
|---|---|---|---:|
| 0 | `gpt-4o` | linha de base | 0,51 a 0,76 |
| 1 | `qwen3.7-flash` | o mais barato com cache | 0,0045 |
| 2 | DeepSeek-V4-Flash-0731 (DeepInfra) | modelo aberto em terceiro, com cache | 0,0077 |
| 3 | `seed-2-0-mini` Flex | chinês, online pela metade | 0,0091 |
| 4 | GLM-4.7-FlashX | chinês, barato, com cache | 0,0120 |
| 5 | `gpt-6-luna` | substituto oficial do `gpt-4o`; cabe no caminho da chave de hoje | 0,0146 |
| 6 | Claude Haiku 5.5 | outro fornecedor ocidental; cache de 512 | 0,0146 |
| 7 | `deepseek-flash` (V4.1) | chinês de primeira mão; metade fora do pico | 0,0161 (pico 0,0322) |
| 8 | Gemma 4 26B-A4B (DeepInfra) | segundo modelo aberto, outra família | 0,0227 |

Reservas: MiniMax-M3.1-Flash e Mistral Small 4. Fora: Gemini (sem cache para esta instrução; o 2.5 Flash-Lite fecha para contas novas; o 3.5 sai 8x o `gpt-6-luna`), GLM-5.3-Flash (raciocínio não desliga), `gpt-5-nano` (sai amanhã), `gpt-4o-mini` (sai em janeiro), Kimi (caro).

**Custo do benchmark:** 50 Frases com duas instruções (a de hoje e a enxuta) são 100 Cartões por modelo: cerca de US$ 0,20 nos oito (preço sem cache, inglês) e US$ 0,76 no `gpt-4o`. Menos de US$ 1, sem contar repetições.

## Instrução menor

`en_iniciante` por parte (tokens): papel 90 · palavra-alvo e expressões 533 · idioma e frase 447 · alinhamento 165 · estrutura 306 · **buscas de foto 283** · **imagem gerada (DALL-E 3) 71** · regras de ouro 156.

- **Foto e imagem somam cerca de 350 tokens (17%)**, fora as linhas `Image:` e `Google Image Search Queries` da estrutura. Na saída, só a linha `Image:` gasta uns 35 dos 240 tokens, em todo Cartão, mesmo sem gerar imagem.
- **Sem cache**, tirar a parte da imagem corta uns 15% da entrada.
- **Com cache**, a instrução custa um décimo e o que pesa é a saída: a alavanca é **pedir menos saída** (o `Image:` só quando for gerar). Tirar o `Image:` corta uns 15% do texto com cache.
- **Abaixo de 1.024 tokens o cache da OpenAI e da Qwen some.** A página da OpenAI mostra que, com leitura a 0,1× e escrita a 1,25×, alongar um prefixo até 1.024 compensa em poucos pedidos.
- Se as buscas e o prompt da imagem forem para a etapa da foto (#1037, #1038), a instrução cai para uns 1.650 tokens e continua acima de 1.024.

## O que o motor teria de mudar (não especificado)

1. **Contar o cache** em `TokenUsage` e `engine/precos.json`, lendo `prompt_tokens_details.cached_tokens` (chat.completions, GLM, MiniMax), `input_tokens_details.cached_tokens` (Responses), `prompt_cache_hit_tokens` (DeepSeek) ou `cache_read_input_tokens` (Anthropic). Sem isso, o custo mostrado fica errado em qualquer modelo com cache.
2. **Caminho do plano:** a instrução sai de `instructions` e vai para uma mensagem `developer` no começo de `input`; antes do 5.6, um `prompt_cache_key` estável.
3. **Desligar o raciocínio:** `reasoning.effort: none` no `gpt-6-luna` (padrão `medium`) e o modo sem raciocínio da DeepSeek e da Qwen. Não conferi se o `gpt-6-luna` aceita a `temperature` que o motor manda.
4. **Outro fornecedor:** `engine/provedores.py` só fala com a OpenAI. DeepSeek (`https://api.deepseek.com`, "OpenAI Format"), Qwen (`compatible-mode/v1`) e MiniMax aceitam a forma do chat.completions: um adaptador quase igual serve aos três. A Anthropic pede outro.
5. **Lista de modelos da chave** (`complemento/modelos_da_ia.json`, `saida` null em tudo): pela OpenAI, `gpt-4o`, `gpt-4o-mini`, `gpt-4.1` e `gpt-4.1-mini` saem em **2027-01-14**, e `gpt-4.1-nano` e `gpt-3.5-turbo` **já saíram em 2026-10-23**. O juiz de fábrica (`image_judge_model: gpt-4.1-mini`, `engine/config.json:56`) sai no mesmo dia.

## O que mudaria a resposta

- A taxa real de repetição e de Cartão perdido (#1036, #1045).
- A qualidade por Idioma, na régua do dono.
- Onde a IA do produto roda (#1046), e se Frases podem ir a fornecedores chineses: decisão de privacidade, não de preço.
- Preços com prazo: Gemini 3.8/3.6 Flash "até 31/12/2026"; armazenamento grátis da Z.ai "por tempo limitado"; o desconto de 51% da DeepInfra no DeepSeek V4.1 não diz prazo.

## O que ficou sem conferir

Preços do Groq; latência e limites do Flex da BytePlus; mínimos de cache do Gemini Flash-Lite, DeepSeek, Z.ai, MiniMax e BytePlus; cache do `qwen3.8-flash`; preço oficial do `kimi-k3`; preços do Ministral e cache da Mistral; `temperature` no `gpt-6-luna`; tokenizadores de cada fornecedor.

## Fontes (lidas em 2026-12-10)

- OpenAI (`https://developers.openai.com/api/docs/`): `pricing`, `guides/prompt-caching`, `guides/batch`, `guides/flex-processing`, `guides/background`, `deprecations`, `models/gpt-6-luna`, `models/gpt-5-nano`, `models/gpt-4o`, `models/gpt-4o-mini`, `models/gpt-4.1-mini`, `models/gpt-4.1-nano`
- Anthropic: https://platform.claude.com/docs/en/about-claude/pricing · https://platform.claude.com/docs/en/build-with-claude/prompt-caching
- Google: https://ai.google.dev/gemini-api/docs/pricing · https://ai.google.dev/gemini-api/docs/caching · https://ai.google.dev/gemini-api/docs/deprecations
- DeepSeek: https://api-docs.deepseek.com/quick_start/pricing · https://api-docs.deepseek.com/guides/kv_cache
- Alibaba: https://www.alibabacloud.com/help/en/model-studio/model-pricing · https://www.alibabacloud.com/help/en/model-studio/context-cache
- Z.ai: https://docs.z.ai/guides/overview/pricing · https://docs.z.ai/guides/capabilities/cache · https://docs.z.ai/guides/vlm/glm-5.3-flash
- Kimi: https://platform.kimi.ai/docs/pricing/chat
- MiniMax: https://platform.minimax.io/docs/pricing/overview · https://platform.minimax.io/docs/api-reference/text-prompt-caching
- BytePlus: https://docs.byteplus.com/en/docs/ModelArk/model-pricing
- Mistral: https://docs.mistral.ai/models/model-cards/mistral-small-4-0-26-03 · https://mistral.ai/pricing
- Terceiros: https://www.together.ai/pricing · https://deepinfra.com/pricing · https://groq.com/pricing (sem preços)
- Código: `engine/generate_cards.py`, `engine/openai_http.py`, `engine/cost_tracker.py`, `engine/config.json`, `engine/prompts/`, `engine/corrigir_frase.py`, `complemento/correcao_da_criacao.py`, `complemento/modelos_da_ia.json` (`origin/main` de hoje)
