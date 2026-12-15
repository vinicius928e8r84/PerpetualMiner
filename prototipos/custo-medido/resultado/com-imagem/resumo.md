# Custo do Cartão com imagem gerada (#1036): resumo

Gerado em 2026-12-15T06:09:07+00:00 pelo `prototipos/custo-medido/medir.py`. Câmbio: US$ 1 = R$ 5.71 (BCE, 2026-12-10).

## Rodadas

| modo | início (UTC) | fim (UTC) | Frases | parou na trava | gasto da rodada | total acumulado |
| --- | --- | --- | --- | --- | --- | --- |
| forcada | 2026-12-15T04:57:28+00:00 | 2026-12-15T05:33:02+00:00 | 20 de 20 | não | US$ 1.4985 (R$ 8.56) | US$ 1.4985 (R$ 8.56) |
| normal | 2026-12-15T05:36:20+00:00 | 2026-12-15T06:07:38+00:00 | 20 de 20 | não | US$ 0.3370 (R$ 1.92) | US$ 1.8355 (R$ 10.48) |

## Lado a lado

| conta | 1 Cartão | 10 Cartões | 500 Cartões | dia de 20 Cartões |
| --- | --- | --- | --- | --- |
| custo-medido (pm-custo-medido, 0 de 50 com imagem gerada) | US$ 0.0173 (R$ 0.10) | US$ 0.1727 (R$ 0.99) | US$ 8.6370 (R$ 49.32) | US$ 0.3455 (R$ 1.97) |
| estimativa da auditoria (home-explica-bench) | US$ 0.0770 (R$ 0.44) | US$ 0.7700 (R$ 4.40) | US$ 38.5000 (R$ 219.84) | US$ 1.5400 (R$ 8.79) |
| **medido agora: Cartão com imagem gerada** (média dos 18 que saíram com ela) | US$ 0.0813 (R$ 0.46) | US$ 0.8130 (R$ 4.64) | US$ 40.6510 (R$ 232.12) | US$ 1.6260 (R$ 9.28) |
| o mesmo, pagando também pelas imagens que caíram (tudo o que a rodada forçada custou ÷ 18) | US$ 0.0901 (R$ 0.51) | US$ 0.9013 (R$ 5.15) | US$ 45.0628 (R$ 257.31) | US$ 1.8025 (R$ 10.29) |
| o que o motor registra para o Cartão com imagem gerada | US$ 0.0349 (R$ 0.20) | US$ 0.3487 (R$ 1.99) | US$ 17.4334 (R$ 99.54) | US$ 0.6973 (R$ 3.98) |
| medido agora: caminho normal (0 de 20 com imagem gerada) | US$ 0.0169 (R$ 0.10) | US$ 0.1685 (R$ 0.96) | US$ 8.4251 (R$ 48.11) | US$ 0.3370 (R$ 1.92) |

## O que o motor registrou x o que a OpenAI cobrou

| modo | etapa | motor registrou (`costs.jsonl`) | OpenAI cobrou (`usage`) | cobrado ÷ registrado |
| --- | --- | --- | --- | --- |
| forcada | texto | US$ 0.1343 (R$ 0.77) | US$ 0.0975 (R$ 0.56) | 0.73x |
| forcada | juiz | US$ 0.2953 (R$ 1.69) | US$ 0.2875 (R$ 1.64) | 0.97x |
| forcada | imagem_gerada | US$ 0.2371 (R$ 1.35) | US$ 1.1135 (R$ 6.36) | 4.70x |
| forcada | **total** | US$ 0.6667 (R$ 3.81) | US$ 1.4985 (R$ 8.56) | 2.25x |
| normal | texto | US$ 0.1279 (R$ 0.73) | US$ 0.0879 (R$ 0.50) | 0.69x |
| normal | juiz | US$ 0.2648 (R$ 1.51) | US$ 0.2491 (R$ 1.42) | 0.94x |
| normal | imagem_gerada | US$ 0.0000 (R$ 0.00) | US$ 0.0000 (R$ 0.00) | - |
| normal | **total** | US$ 0.3926 (R$ 2.24) | US$ 0.3370 (R$ 1.92) | 0.86x |

## Imagem gerada, chamada por chamada

18 chamadas, 18 com resposta; média cobrada por imagem: US$ 0.0619 (R$ 0.35). O motor registra US$ 0.0132 (R$ 0.08) por imagem: 4.7x menos que o cobrado.

| modo | Frase | qualidade (resposta) | tamanho | tokens de saída | tokens do prompt | cobrado | segundos | erro |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| forcada | en-01 | xhigh | 1024x1024 | 3122 | 9 | US$ 0.0937 (R$ 0.54) | 47 | - |
| forcada | ru-01 | high | 1024x1024 | 1756 | 19 | US$ 0.0528 (R$ 0.30) | 27 | - |
| forcada | ru-02 | high | 1024x1024 | 1756 | 21 | US$ 0.0528 (R$ 0.30) | 28 | - |
| forcada | en-03 | high | 1024x1024 | 1756 | 8 | US$ 0.0527 (R$ 0.30) | 29 | - |
| forcada | ru-03 | high | 1024x1024 | 1756 | 21 | US$ 0.0528 (R$ 0.30) | 84 | - |
| forcada | en-04 | high | 1024x1024 | 1756 | 8 | US$ 0.0527 (R$ 0.30) | 27 | - |
| forcada | ru-04 | high | 1024x1024 | 1756 | 20 | US$ 0.0528 (R$ 0.30) | 26 | - |
| forcada | en-11 | xhigh | 1024x1024 | 3122 | 8 | US$ 0.0937 (R$ 0.54) | 37 | - |
| forcada | ru-08 | high | 1024x1024 | 1756 | 22 | US$ 0.0528 (R$ 0.30) | 31 | - |
| forcada | en-12 | xhigh | 1024x1024 | 3122 | 10 | US$ 0.0937 (R$ 0.54) | 36 | - |
| forcada | ru-09 | high | 1024x1024 | 1756 | 24 | US$ 0.0528 (R$ 0.30) | 25 | - |
| forcada | en-13 | high | 1024x1024 | 1756 | 8 | US$ 0.0527 (R$ 0.30) | 23 | - |
| forcada | ru-10 | high | 1024x1024 | 1756 | 29 | US$ 0.0528 (R$ 0.30) | 19 | - |
| forcada | en-21 | high | 1024x1024 | 1756 | 8 | US$ 0.0527 (R$ 0.30) | 20 | - |
| forcada | ru-15 | high | 1024x1024 | 1756 | 19 | US$ 0.0528 (R$ 0.30) | 24 | - |
| forcada | en-22 | high | 1024x1024 | 1756 | 8 | US$ 0.0527 (R$ 0.30) | 24 | - |
| forcada | ru-16 | xhigh | 1024x1024 | 3122 | 23 | US$ 0.0938 (R$ 0.54) | 42 | - |
| forcada | en-23 | high | 1024x1024 | 1756 | 9 | US$ 0.0527 (R$ 0.30) | 21 | - |

## Taxa de geração

### forcada: 18 de 20 Cartões com imagem gerada

| Frase | Termo | imagem | desfecho do motor | nota da melhor foto | nota da gerada | fotos baixadas |
| --- | --- | --- | --- | --- | --- | --- |
| en-01 | wheelbarrow | gerada | generated_defaulted | 85 | 70 | 24 |
| ru-01 | сковорода | gerada | generated_defaulted | 75 | 90 | 24 |
| en-02 | kettle | nenhuma | generation_failed_real_too_weak | 85 | None | 24 |
| ru-02 | сугроб | gerada | generated_defaulted | 85 | 70 | 24 |
| en-03 | lighthouse | gerada | generated_defaulted | 90 | 75 | 24 |
| ru-03 | ёжик | gerada | generated_won | 95 | 95 | 24 |
| en-04 | squirrel | gerada | generated_defaulted | 85 | 70 | 24 |
| ru-04 | подоконник | gerada | generated_won | 95 | 95 | 24 |
| en-11 | grudge | gerada | generated_defaulted | 85 | 60 | 24 |
| ru-08 | тоска | gerada | generated_won | 85 | 90 | 24 |
| en-12 | reluctant | gerada | generated_won | 75 | 85 | 24 |
| ru-09 | совесть | gerada | generated_won | 85 | 85 | 24 |
| en-13 | nostalgia | gerada | generated_won | 90 | 90 | 24 |
| ru-10 | надежда | gerada | generated_defaulted | 85 | 70 | 24 |
| en-21 | give up | gerada | generated_defaulted | 85 | 60 | 22 |
| ru-15 | вешать нос | gerada | generated_defaulted | 70 | 85 | 24 |
| en-22 | look forward to | gerada | generated_won | 85 | 85 | 24 |
| ru-16 | бить баклуши | gerada | generated_won | 90 | 90 | 24 |
| en-23 | a piece of cake | gerada | generated_defaulted | 75 | 65 | 24 |
| ru-17 | как раз | nenhuma | generation_failed_real_too_weak | 90 | None | 24 |

### normal: 0 de 20 Cartões com imagem gerada

| Frase | Termo | imagem | desfecho do motor | nota da melhor foto | nota da gerada | fotos baixadas |
| --- | --- | --- | --- | --- | --- | --- |
| en-01 | wheelbarrow | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-01 | сковорода | foto_real | real_won_before_generation | 90 | None | 24 |
| en-02 | kettle | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-02 | сугроб | foto_real | real_won_before_generation | 90 | None | 24 |
| en-03 | lighthouse | foto_real | real_won_before_generation | 90 | None | 24 |
| ru-03 | ёжик | foto_real | real_won_before_generation | 95 | None | 24 |
| en-04 | squirrel | foto_real | real_won_before_generation | 90 | None | 24 |
| ru-04 | подоконник | foto_real | real_won_before_generation | 95 | None | 24 |
| en-11 | grudge | foto_real | real_won_before_generation | 90 | None | 24 |
| ru-08 | тоска | foto_real | real_accepted_before_generation | 85 | None | 24 |
| en-12 | reluctant | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-09 | совесть | foto_real | real_accepted_before_generation | 85 | None | 24 |
| en-13 | nostalgia | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-10 | надежда | foto_real | real_accepted_before_generation | 85 | None | 24 |
| en-21 | give up | foto_real | real_accepted_before_generation | 85 | None | 22 |
| ru-15 | вешать нос | foto_real | real_accepted_before_generation | 85 | None | 24 |
| en-22 | look forward to | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-16 | бить баклуши | foto_real | real_won_before_generation | 90 | None | 24 |
| en-23 | a piece of cake | foto_real | real_accepted_before_generation | 85 | None | 24 |
| ru-17 | как раз | foto_real | real_accepted_before_generation | 85 | None | 24 |

Rodada anterior (custo-medido, caminho normal, 50 Cartões): 0 de 50 com imagem gerada.

## Imagens que caíram depois de a OpenAI responder 200

2 (forcada en-02, forcada ru-17): a resposta chegou cortada, sem `usage`, e o motor não tentou de novo. A OpenAI já tinha gerado a imagem, então ela entra como cobrada pela média das imagens medidas (US$ 0.0619 (R$ 0.35) cada); só o painel confirma.

## Retentativas e chamadas que caíram

| modo | etapa | chamadas | com erro | erros | a mais na mesma Frase |
| --- | --- | --- | --- | --- | --- |
| forcada | imagem_gerada | 18 | 0 | - | 0 |
| forcada | juiz | 21 | 1 | openai_unreachable | 1 |
| forcada | juiz (2ª rodada, com a gerada) | 18 | 0 | - | 0 |
| forcada | texto | 20 | 1 | openai_unreachable | 0 |
| forcada | texto (nova tentativa) | 2 | 0 | - | 0 |
| normal | juiz | 22 | 2 | openai_unreachable | 2 |
| normal | texto | 20 | 0 | - | 0 |

Uma chamada que caiu sem resposta (tempo esgotado) não traz `usage`: entra aqui como US$ 0, e só o painel diz se a OpenAI cobrou. Foram 3; se a OpenAI cobrou todas pela média da etapa, são mais US$ 0.0297 (R$ 0.17) fora da conta. O erro com status 500 voltou sem `usage`; pedido que falha no servidor, em regra, não é cobrado.

## Fonte de cada número

- **Medido (o que a OpenAI cobrou)**: o `usage` que a própria OpenAI devolve em cada resposta (tokens de entrada, de saída e em cache) x a tabela Standard de https://developers.openai.com/api/docs/pricing, conferida em 2026-12-15 (gpt-image-2.5-flare: imagem de saída US$ 30/1M, texto de entrada US$ 5/1M; gpt-4o US$ 2,50/10; gpt-4.1-mini US$ 0,40/1,60). A voz de reserva, que não traz `usage`, entra pelas letras x o preço do motor.
- **Registrado pelo motor**: o `costs.jsonl` que o próprio motor escreve em cada Envio (a imagem gerada a preço fixo de `engine/precos.json`).
- **API de custos e painel da OpenAI**: a chave do projeto não tem o escopo `api.usage.read` (`/v1/organization/costs` responde 403), `/v1/usage` volta vazio e `/v1/dashboard/billing/*` só aceita sessão do navegador. O painel (platform.openai.com/usage) fica para o dono conferir, na janela das rodadas acima.

O custo por etapa, a distribuição e o tempo de cada rodada estão em `resumo-forcada.md` e `resumo-normal.md`.
