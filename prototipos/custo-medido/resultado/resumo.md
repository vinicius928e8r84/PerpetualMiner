# Custo medido (#1036): resumo

Gerado em 2026-12-15T02:57:39+00:00 pelo `prototipos/custo-medido/medir.py`. Câmbio: US$ 1 = R$ 5.71 (BCE, 2026-12-10).

## Rodadas

| modo | início (UTC) | fim (UTC) | Frases | parou na trava | gasto da rodada | total acumulado |
| --- | --- | --- | --- | --- | --- | --- |
| centavos | 2026-12-15T01:58:20+00:00 | 2026-12-15T02:00:13+00:00 | 2 de 2 | não | US$ 0.0411 (R$ 0.23) | US$ 0.0411 (R$ 0.23) |
| rodada | 2026-12-15T02:00:27+00:00 | 2026-12-15T02:57:39+00:00 | 50 de 50 | não | US$ 0.8637 (R$ 4.93) | US$ 0.9048 (R$ 5.17) |

## centavos: 2 Cartões

### Custo por etapa

| etapa | chamadas | total | média por Cartão | sem usage real |
| --- | --- | --- | --- | --- |
| texto | 2 | US$ 0.0130 (R$ 0.07) | US$ 0.0065 (R$ 0.04) | 0 |
| juiz | 2 | US$ 0.0281 (R$ 0.16) | US$ 0.0141 (R$ 0.08) | 0 |
| **total** | 4 | **US$ 0.0411 (R$ 0.23)** | **US$ 0.0205 (R$ 0.12)** |  |

### Projeção pela média por Cartão

| quanto | custo |
| --- | --- |
| 1 Cartão | US$ 0.0205 (R$ 0.12) |
| 10 Cartões | US$ 0.2054 (R$ 1.17) |
| um dia de uso (20 Cartões) | US$ 0.4109 (R$ 2.35) |

### Distribuição por Cartão

- mais barato: US$ 0.0194 (R$ 0.11) (en-33, complacency)
- do meio (mediana): US$ 0.0205 (R$ 0.12)
- média: US$ 0.0205 (R$ 0.12)

Os 5 mais caros:

| Frase | Termo | classe | custo | motivo |
| --- | --- | --- | --- | --- |
| ru-21 | самовар | concreto | US$ 0.0217 (R$ 0.12) | 24 fotos ao juiz (59.4 MB) |
| en-33 | complacency | abstrato | US$ 0.0194 (R$ 0.11) | 24 fotos ao juiz (26.9 MB) |

### Imagem do Cartão

| Idioma | classe | foto real | gerada | pulada | nenhuma | outro |
| --- | --- | --- | --- | --- | --- | --- |
| en | abstrato | 1 | 0 | 0 | 0 | 0 |
| ru | concreto | 1 | 0 | 0 | 0 | 0 |

Qualidade que a API escolheu (o motor não manda `quality`): nenhuma imagem gerada

### Tempo

| etapa | mediana (s) | pior (s) | vezes |
| --- | --- | --- | --- |
| texto | 2.3 | 2.4 | 2 |
| voz | 0.6 | 0.6 | 2 |
| imagem | 51.6 | 61.4 | 2 |
| chamada: texto | 2.3 | 2.4 | 2 |
| chamada: voz_do_google | 0.3 | 0.3 | 4 |
| chamada: juiz | 22.6 | 25.3 | 2 |
| Cartão inteiro (Envio) | 55.9 | 66.3 | 2 |

### Cartões que não entraram

nenhum

## rodada: 50 Cartões

### Custo por etapa

| etapa | chamadas | total | média por Cartão | sem usage real |
| --- | --- | --- | --- | --- |
| texto | 50 | US$ 0.2230 (R$ 1.27) | US$ 0.0045 (R$ 0.03) | 0 |
| texto (nova tentativa) | 4 | US$ 0.0197 (R$ 0.11) | US$ 0.0004 (R$ 0.00) | 0 |
| juiz | 52 | US$ 0.6210 (R$ 3.55) | US$ 0.0124 (R$ 0.07) | 0 |
| **total** | 106 | **US$ 0.8637 (R$ 4.93)** | **US$ 0.0173 (R$ 0.10)** |  |

### Projeção pela média por Cartão

| quanto | custo |
| --- | --- |
| 1 Cartão | US$ 0.0173 (R$ 0.10) |
| 10 Cartões | US$ 0.1727 (R$ 0.99) |
| um dia de uso (20 Cartões) | US$ 0.3455 (R$ 1.97) |

### Distribuição por Cartão

- mais barato: US$ 0.0139 (R$ 0.08) (en-05, ladder)
- do meio (mediana): US$ 0.0170 (R$ 0.10)
- média: US$ 0.0173 (R$ 0.10)

Os 5 mais caros:

| Frase | Termo | classe | custo | motivo |
| --- | --- | --- | --- | --- |
| en-25 | run out of | expressao | US$ 0.0236 (R$ 0.13) | 2 pedidos de texto; 24 fotos ao juiz (33.5 MB) |
| en-09 | to knead | concreto | US$ 0.0228 (R$ 0.13) | 2 pedidos de texto; 22 fotos ao juiz (32.2 MB) |
| en-01 | wheelbarrow | concreto | US$ 0.0210 (R$ 0.12) | 24 fotos ao juiz (49.6 MB) |
| ru-01 | сковорода | concreto | US$ 0.0201 (R$ 0.11) | 24 fotos ao juiz (79.5 MB) |
| ru-04 | подоконник | concreto | US$ 0.0195 (R$ 0.11) | 24 fotos ao juiz (40.3 MB) |

### Imagem do Cartão

| Idioma | classe | foto real | gerada | pulada | nenhuma | outro |
| --- | --- | --- | --- | --- | --- | --- |
| en | abstrato | 10 | 0 | 0 | 0 | 0 |
| en | concreto | 10 | 0 | 0 | 0 | 0 |
| en | expressao | 10 | 0 | 0 | 0 | 0 |
| ru | abstrato | 7 | 0 | 0 | 0 | 0 |
| ru | concreto | 7 | 0 | 0 | 0 | 0 |
| ru | expressao | 6 | 0 | 0 | 0 | 0 |

Qualidade que a API escolheu (o motor não manda `quality`): nenhuma imagem gerada

### Tempo

| etapa | mediana (s) | pior (s) | vezes |
| --- | --- | --- | --- |
| texto | 2.3 | 124.6 | 50 |
| voz | 0.7 | 3.0 | 50 |
| imagem | 52.7 | 185.8 | 50 |
| chamada: texto | 2.3 | 120.2 | 50 |
| chamada: voz_do_google | 0.4 | 2.6 | 100 |
| chamada: juiz | 19.5 | 122.3 | 52 |
| chamada: texto (nova tentativa) | 2.2 | 2.4 | 4 |
| Cartão inteiro (Envio) | 57.1 | 193.6 | 50 |

### Cartões que não entraram

nenhum

## Três contas: a tabela do motor, o medidor e o painel da OpenAI

| conta | total (ensaio de centavos + rodada) |
| --- | --- |
| tabela do motor (`costs.jsonl`, preço fixo da imagem) | US$ 1.0214 (R$ 5.83) |
| medidor (`usage` que a OpenAI devolve em cada chamada) | US$ 0.9048 (R$ 5.17) |
| painel Usage da OpenAI | a conferir (abaixo) |

Por modelo, pelo medidor (o painel agrupa assim):

| modelo | medidor |
| --- | --- |
| gpt-4.1-mini | US$ 0.6491 (R$ 3.71) |
| gpt-4o | US$ 0.2557 (R$ 1.46) |

### Como conferir no painel

1. Espere o dia seguinte (o painel atrasa até 24 h).
2. Abra https://platform.openai.com/usage , escolha o projeto da chave e, em *API keys*, só ela.
3. Período: de 2026-12-15T01:58:20+00:00 a 2026-12-15T02:57:39+00:00 (UTC); o painel mostra por dia, então pegue os dias inteiros.
4. Anote o total em dólar (e, se der, o de cada modelo da tabela acima).
5. Rode `bash prototipos/custo-medido/medir.sh painel <total em US$>`: este resumo ganha a linha do painel e a diferença.
