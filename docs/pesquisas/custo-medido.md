# Custo medido de 50 Cartões: conjunto de teste e plano de medição (#1036)

Hoje: 2026-12-10. **Nada foi gasto:** nenhuma API paga foi chamada e nenhuma conta foi criada. Este documento fixa o conjunto de teste dos três benchmarks e o plano da medição, com a estimativa do que ela custa; a medição roda só com a chave de teste; o ok do dono (até US$ 3) saiu em 2026-12-10, ver o fim. Câmbio do BCE de 2026-12-10 (o mesmo da #1039): US$ 1 = R$ 5,71.

## O conjunto de teste

`docs/pesquisas/conjunto-de-teste/frases.json`: 60 Frases inventadas para este fim, nenhuma do dono e nenhuma de obra com direito autoral. Uma Frase, um Termo, um Cartão.

| | concreto | abstrato | expressão | total |
|---|---|---|---|---|
| inglês, medidas | 10 | 10 | 10 | 30 |
| russo, medidas | 7 | 7 | 6 | 20 |
| reserva (só benchmarks) | 3 | 3 | 4 | 10 |

- **concreto**: o Termo se fotografa (`wheelbarrow`, `сковорода`); a foto da internet deve servir.
- **abstrato**: sem imagem óbvia (`grudge`, `тоска`); é onde o juiz recusa e a geração aparece, ou onde o `image_guard` pula a imagem.
- **expressão**: verbo frasal ou idiomatismo (`to break the ice`, `водить за нос`).
- 7 Frases trazem `contexto` (vídeo, série, podcast inventados), para passar pelo caminho do `[Context: ...]`.
- `medir: true` marca os 50 da medição. O mesmo arquivo serve à #1043 (foto), #1044 (imagem gerada) e #1045 (texto). Depois do primeiro benchmark não se edita: Frase nova ganha id novo, a que sai fica com `retirada: true`.

`docs/pesquisas/conjunto-de-teste/perfil-de-teste.json`: as opções de fábrica (`lib/ajustes-de-envio.js` `PADRAO`, `engine/config.json`, nível `iniciante`) num lugar que não é o do dono: pasta de dados temporária, baralho `PerpetualMiner-Teste::*`, nenhuma coleção do Anki, a chave de teste numa variável de ambiente fora do repo.

## O que o registro de hoje já mostra e o que não mostra

O `costs.jsonl` (`engine/cost_tracker.py`) grava uma linha por chamada:

| etapa | registro | é medido? |
|---|---|---|
| texto do Cartão e as novas tentativas | `tokens` (pelo `complemento/ia_dos_cartoes.py`), uma linha por chamada | sim: tokens que a API devolve, preço da tabela |
| triagem do Termo (`image_guard`, `gpt-4o-mini`) | `tokens` | sim |
| juiz (`image_judge`, `gpt-4.1-mini`), inclusive o segundo, depois da geração | `tokens` | sim |
| imagem gerada | `image`, `source: "dalle"` | **não**: grava o preço fixo de `precos.json` (US$ 0,01317, a qualidade média suposta); o `usage` que a API devolve é jogado fora em `openai_http.imagem` |
| voz | nada quando o Google responde (grátis); a reserva da OpenAI (`tts-1`) grava pelo número de letras (`complemento/custos.anotar_a_voz`) | só pela tabela |
| tempo de cada etapa | nada | não |

Por isso a medição não pode só ler o `costs.jsonl`: a etapa de que o dono mais desconfia (a imagem gerada) é justamente a que ele não mede.

## Como medir (sem mudar o produto)

Um roteiro descartável na branch `prototype/custo-medido` (nunca na main):

1. Cria a pasta de dados temporária e monta a configuração do motor como o Envio monta (`complemento/motor_do_envio.configuracao_do_motor`) com o perfil de teste.
2. Para cada Frase com `medir: true`, na ordem do arquivo, roda as etapas que o Envio roda: texto (`generate_cards`), triagem, busca no Openverse, juiz, geração quando o motor decide, voz.
3. **Medidor:** envolve `provedores.texto`, `provedores.imagem`, o juiz e a voz, sem mudar o código deles, e grava por chamada: id da Frase, etapa, tentativa, modelo, tokens de entrada, de saída, de imagem e em cache, o `usage` da imagem (de onde sai a qualidade que a API escolheu e o preço real), número e tamanho das fotos mandadas ao juiz, e o tempo.
4. Ao lado, o `costs.jsonl` da pasta temporária, para conferir as duas contas.
5. **Para sozinho** quando o gasto somado (pelo `usage` real) passar de US$ 2,70, antes de bater o teto de US$ 3.
6. No dia seguinte (o painel da OpenAI atrasa), o dono olha o uso da chave de teste em *Usage* e manda o número ou um print. A medição compara: medidor, `costs.jsonl` e painel do fornecedor.

## O que sai (o comentário de resposta da #1036)

- Custo por etapa (texto, novas tentativas, triagem, juiz, geração, segundo juiz, voz), em dólar e em real, com a média **e a distribuição**: o Cartão mais barato, o do meio, os 5 mais caros, cada caro com o motivo (nova tentativa, duas rodadas de juiz, geração em `high`, foto grande).
- Em quantos dos 50 o motor gerou a imagem, em quantos pulou a imagem, por classe e por Idioma.
- Que qualidade a API escolheu de fato quando o motor não manda `quality`.
- Tempo por etapa e por Cartão (mediana e o pior).
- A diferença entre a conta da tabela do motor, o medidor e o painel da OpenAI.

## Quanto a medição custa (estimativa, antes de gastar)

Por Cartão, com a conta do mapa e as pesquisas #1038 e #1039:

| etapa | normal | pior caso |
|---|---|---|
| texto (`gpt-4o`, instrução de 6 a 9 KB) | US$ 0,011 | 0,022 (uma nova tentativa) |
| triagem (`gpt-4o-mini`) | 0,0001 | 0,0001 |
| juiz (24 fotos cheias, `gpt-4.1-mini`) | 0,0136 | 0,027 (a segunda rodada) |
| imagem gerada (só quando nenhuma foto serve) | 0,013 (`medium`) | 0,053 (`high`, o `auto` pode escolher) |
| voz | 0 | 0,001 |

- **Esperado, 50 Cartões:** US$ 1,55 a 2,15 (R$ 8,85 a 12,28), supondo que 30% gerem imagem; o primeiro valor com a imagem em `medium`, o segundo em `high`.
- **Pior caso, 50 Cartões:** cerca de US$ 5 (R$ 28,55); não acontece porque o roteiro para em US$ 2,70.
- **Teto aprovado pelo dono: US$ 3 (R$ 17,13)**, como a #1036 já previa. Se o roteiro parar antes dos 50, o que parou já é a resposta (o custo é mais alto do que a conta), e o relatório diz em quantos Cartões parou.

## O que o dono decidiu (2026-12-10)

1. **Gasto aprovado: até US$ 3 (R$ 17,13) nos 50 Cartões.**
2. **Chave: de um projeto da OpenAI que já existe** (não um projeto novo), entregue fora do repo. Consequências para o roteiro: não há limite de US$ 3 no projeto, então a parada em US$ 2,70 do roteiro é a única trava e tem de ser testada antes da rodada; o painel *Usage* mistura o uso do dono com o do teste, então o roteiro grava o início e o fim da rodada e o dono lê o painel filtrado pela chave (se o painel separar por chave) ou por modelo naquele intervalo.
3. **Conjunto de teste aprovado como está**: congelado a partir de agora, pelas regras de `frases.json`.
4. Depois da rodada, o dono manda o número do painel *Usage* para a conferência.
