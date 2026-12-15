<!-- @generated por prototipos/busca-imagem/analise.py. DO NOT EDIT: rode o roteiro de novo. -->

# Busca de imagem: a taxa de foto boa por estratégia

Rotulador grátis: `meta/muse-ember-1.1:free`. Foto boa: nota >= 75 e sem erro grave.

## Nos 50 Cartões medidos

| Estratégia | Candidatas por Cartão | Fotos que o juiz vê | Cartões com foto boa | concreto · abstrato · expressão | Com 2 ou mais fotos boas | Com foto usável (corte de hoje, 55) |
|---|---:|---:|---:|---:|---:|---:|
| Hoje: busca do benchmark, juiz gpt-4.1-mini (a foto em que o dono votou) | 13,6 | 1,0 | **17 de 50** | 11/17 · 4/17 · 2/16 | 0 | 29 |
| Busca do benchmark, juiz barato qwen3.8-flash | 13,6 | 1,0 | **19 de 50** | 11/17 · 4/17 · 4/16 | 0 | 34 |
| Busca do benchmark, sem juiz: a 1ª foto da busca | 13,6 | 1,0 | **11 de 50** | 6/17 · 5/17 · 0/16 | 0 | 16 |
| Busca do benchmark, sem juiz: a 1ª do SigLIP | 13,6 | 1,0 | **19 de 50** | 12/17 · 4/17 · 3/16 | 0 | 29 |
| Busca do benchmark, teto (todas as fotos, até 24) | 13,6 | 13,6 | **27 de 50** | 14/17 · 8/17 · 5/16 | 19 | 46 |
| Consultas de cena, Openverse: 4 primeiras de cada consulta, teto (até 24) | 22,8 | 22,8 | **36 de 50** | 17/17 · 11/17 · 8/16 | 29 | 49 |
| Consultas de cena, Openverse: 8 do SigLIP, teto | 23,9 | 7,9 | **30 de 50** | 17/17 · 8/17 · 5/16 | 26 | 47 |
| Consultas de cena, Commons: 8 do SigLIP, teto | 9,8 | 6,9 | **17 de 50** | 12/17 · 4/17 · 1/16 | 11 | 37 |
| Só o Termo como consulta, no idioma dele, Openverse: teto (até 8) | 6,5 | 6,5 | **18 de 50** | 14/17 · 3/17 · 1/16 | 13 | 31 |
| A Frase em inglês como consulta, Openverse: teto | 0,7 | 0,7 | **1 de 50** | 0/17 · 0/17 · 1/16 | 0 | 5 |
| Cena, Openverse + Commons + Frase: 8 do SigLIP, teto | 34,4 | 8,0 | **30 de 50** | 17/17 · 8/17 · 5/16 | 25 | 46 |
| O mesmo, só licença que deixa uso comercial: 8 do SigLIP, teto | 20,7 | 7,9 | **28 de 50** | 16/17 · 7/17 · 5/16 | 21 | 47 |
| O mesmo, sem juiz: a 1ª do SigLIP | 34,4 | 1,0 | **17 de 50** | 11/17 · 3/17 · 3/16 | 0 | 28 |
| Tudo junto (cena + busca do benchmark): 8 do SigLIP, teto | 46,2 | 8,0 | **33 de 50** | 17/17 · 9/17 · 7/16 | 24 | 46 |

## Nos 20 Cartões em que o texto do motor de verdade existe

| Estratégia | Candidatas por Cartão | Fotos que o juiz vê | Cartões com foto boa | concreto · abstrato · expressão | Com 2 ou mais fotos boas | Com foto usável (corte de hoje, 55) |
|---|---:|---:|---:|---:|---:|---:|
| Motor de verdade: as consultas que ele tira do texto do Cartão, teto (24 fotos) | 23,7 | 23,7 | **14 de 20** | 2/2 · 8/10 · 4/8 | 9 | 19 |
| Motor de verdade + consultas de cena, teto (até 48 fotos) | 46,9 | 46,9 | **17 de 20** | 2/2 · 9/10 · 6/8 | 15 | 20 |
| Motor de verdade, sem juiz: a 1ª foto da busca | 1,0 | 1,0 | **2 de 20** | 2/2 · 0/10 · 0/8 | 0 | 3 |
| Hoje: busca do benchmark, juiz gpt-4.1-mini (a foto em que o dono votou) | 13,8 | 1,0 | **3 de 20** | 1/2 · 1/10 · 1/8 | 0 | 9 |
| Busca do benchmark, juiz barato qwen3.8-flash | 13,8 | 1,0 | **5 de 20** | 1/2 · 2/10 · 2/8 | 0 | 14 |
| Busca do benchmark, sem juiz: a 1ª foto da busca | 13,8 | 1,0 | **4 de 20** | 2/2 · 2/10 · 0/8 | 0 | 6 |
| Busca do benchmark, sem juiz: a 1ª do SigLIP | 13,8 | 1,0 | **6 de 20** | 2/2 · 2/10 · 2/8 | 0 | 11 |
| Busca do benchmark, teto (todas as fotos, até 24) | 13,8 | 13,8 | **9 de 20** | 2/2 · 4/10 · 3/8 | 6 | 20 |
| Consultas de cena, Openverse: 4 primeiras de cada consulta, teto (até 24) | 23,2 | 23,2 | **13 de 20** | 2/2 · 6/10 · 5/8 | 8 | 20 |
| Consultas de cena, Openverse: 8 do SigLIP, teto | 24,3 | 8,0 | **9 de 20** | 2/2 · 4/10 · 3/8 | 8 | 20 |
| Consultas de cena, Commons: 8 do SigLIP, teto | 10,8 | 7,2 | **5 de 20** | 2/2 · 2/10 · 1/8 | 4 | 15 |
| Só o Termo como consulta, no idioma dele, Openverse: teto (até 8) | 5,5 | 5,5 | **3 de 20** | 2/2 · 1/10 · 0/8 | 2 | 9 |
| A Frase em inglês como consulta, Openverse: teto | 0,8 | 0,8 | **0 de 20** | 0/2 · 0/10 · 0/8 | 0 | 3 |
| Cena, Openverse + Commons + Frase: 8 do SigLIP, teto | 36,0 | 8,0 | **9 de 20** | 2/2 · 4/10 · 3/8 | 8 | 19 |
| O mesmo, só licença que deixa uso comercial: 8 do SigLIP, teto | 21,9 | 8,0 | **8 de 20** | 2/2 · 4/10 · 2/8 | 5 | 20 |
| O mesmo, sem juiz: a 1ª do SigLIP | 36,0 | 1,0 | **4 de 20** | 1/2 · 1/10 · 2/8 | 0 | 9 |
| Tudo junto (cena + busca do benchmark): 8 do SigLIP, teto | 48,1 | 8,0 | **10 de 20** | 2/2 · 4/10 · 4/8 | 7 | 19 |

## Por Idioma (Cartões com foto boa)

| Estratégia | en | ru |
|---|---:|---:|
| Hoje: busca do benchmark, juiz gpt-4.1-mini (a foto em que o dono votou) | 11 de 30 | 6 de 20 |
| Busca do benchmark, juiz barato qwen3.8-flash | 12 de 30 | 7 de 20 |
| Busca do benchmark, sem juiz: a 1ª foto da busca | 7 de 30 | 4 de 20 |
| Busca do benchmark, sem juiz: a 1ª do SigLIP | 13 de 30 | 6 de 20 |
| Busca do benchmark, teto (todas as fotos, até 24) | 18 de 30 | 9 de 20 |
| Consultas de cena, Openverse: 4 primeiras de cada consulta, teto (até 24) | 20 de 30 | 16 de 20 |
| Consultas de cena, Openverse: 8 do SigLIP, teto | 16 de 30 | 14 de 20 |
| Consultas de cena, Commons: 8 do SigLIP, teto | 8 de 30 | 9 de 20 |
| Só o Termo como consulta, no idioma dele, Openverse: teto (até 8) | 14 de 30 | 4 de 20 |
| A Frase em inglês como consulta, Openverse: teto | 1 de 30 | 0 de 20 |
| Cena, Openverse + Commons + Frase: 8 do SigLIP, teto | 16 de 30 | 14 de 20 |
| O mesmo, só licença que deixa uso comercial: 8 do SigLIP, teto | 16 de 30 | 12 de 20 |
| O mesmo, sem juiz: a 1ª do SigLIP | 10 de 30 | 7 de 20 |
| Tudo junto (cena + busca do benchmark): 8 do SigLIP, teto | 19 de 30 | 14 de 20 |

## O filtro do SigLIP: a foto boa sobrevive ao corte?

Só os Cartões com alguma foto boa na lista. A coluna diz em quantos a foto boa fica entre as k primeiras do SigLIP.

| Lista | Texto comparado com a foto | Cartões com foto boa | 1 foto | 2 | 4 | 8 | 12 |
|---|---|---:|---:|---:|---:|---:|---:|
| Busca do benchmark (até 24 fotos) | cena | 27 | 19 | 23 | 25 | 27 | 27 |
| Busca do benchmark (até 24 fotos) | legenda | 27 | 14 | 14 | 21 | 25 | 27 |
| Busca do benchmark (até 24 fotos) | termo | 27 | 12 | 18 | 22 | 27 | 27 |
| Consultas de cena no Openverse (até 24 fotos) | cena | 36 | 19 | 23 | 29 | 31 | 36 |
| Consultas de cena no Openverse (até 24 fotos) | legenda | 36 | 20 | 24 | 30 | 35 | 36 |
| Consultas de cena no Openverse (até 24 fotos) | termo | 36 | 20 | 25 | 30 | 32 | 32 |

## De cada lista de fotos, quantas são boas

| Lista | Cartões | Palavras por consulta | Fotos rotuladas | Boas | Com erro grave |
|---|---:|---:|---:|---:|---:|
| Busca do benchmark (1 consulta longa e 2 cortes dela) | 50 | 3,7 | 679 | 92 (14%) | 300 (44%) |
| Consultas de cena (6 curtas, 4 fotos de cada) | 50 | 2,2 | 1139 | 132 (12%) | 519 (46%) |
| Motor de verdade (3 curtas, 8 fotos de cada) | 20 | 2 | 474 | 35 (7%) | 248 (52%) |

## Qual consulta de cena traz a foto boa (4 fotos de cada, 50 Cartões)

| Consulta | Palavras | Fotos rotuladas | Boas | Cartões com foto boa vinda dela |
|---|---:|---:|---:|---:|
| 1: o objeto ou a ação | 2,0 | 195 | 38 | 21 |
| 2: um sinônimo | 2 | 198 | 30 | 14 |
| 3: um símbolo | 2,1 | 195 | 26 | 15 |
| 4: ação ou rosto de pessoa | 2,3 | 190 | 9 | 9 |
| 5: a cena larga | 2,4 | 189 | 10 | 9 |
| 6: outra forma de dizer | 2,1 | 172 | 19 | 12 |

## Qual consulta do motor de verdade traz a foto boa (8 fotos de cada, 20 Cartões)

| Consulta | Palavras | Fotos rotuladas | Boas | Cartões com foto boa vinda dela |
|---|---:|---:|---:|---:|
| 1ª do texto do Cartão: a palavra direta | 1,5 | 160 | 14 | 7 |
| 2ª: um símbolo concreto | 2,0 | 151 | 18 | 7 |
| 3ª: ação ou rosto de pessoa | 2,5 | 160 | 3 | 3 |

## As imagens geradas que já existiam (modelo de hoje, #1044)

| Cartão | Classe | Nota do rotulador | Erro grave para o rotulador | Erro grave para o dono | A foto de hoje teve erro grave para o dono |
|---|---|---:|---|---|---|
| en-15 (awkward) | abstrato | 83 | não | não | sem voto |
| en-16 (resent) | abstrato | 72 | não | não | sim |
| en-18 (fairness) | abstrato | 24 | sim: Prominent readable text poster dominates; equal shares relevant but unusable as photo | não | sim |
| en-21 (give up) | expressao | 22 | sim: Prominent GIVE UP text on rock makes photo unusable | não | sim |
| en-22 (look forward to) | expressao | 45 | não | não | não |
| en-29 (the last straw) | expressao | 25 | sim: Literal drinking straw with prominent explanatory text; wrong sense. | sim | sim |
| ru-14 (справедливость) | abstrato | 48 | sim: Children playing fairly, but prominent English text signs dominate image. | não | sim |

## O rotulador contra o dono

44 fotos dos pares de 15/12; o dono marcou erro grave em 33.

| Corte da nota | Concorda com o dono | Boa para o rotulador, grave para o dono | Ruim para o rotulador, sem erro grave para o dono |
|---:|---:|---:|---:|
| 55 | 26 de 44 | 16 | 2 |
| 65 | 30 de 44 | 12 | 2 |
| 75 | 37 de 44 | 4 | 3 |
| 85 | 38 de 44 | 1 | 5 |

Erro grave para o dono, por classe: concreto 4 de 12 fotos; abstrato 12 de 13 fotos; expressao 17 de 19 fotos.

Contra o juiz forte pago (`x-ai/grok-4.7`), em 277 fotos: correlação 0,86; mesmo lado do corte 55 em 221.
