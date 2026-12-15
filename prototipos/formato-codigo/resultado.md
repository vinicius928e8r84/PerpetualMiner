## Custo, tokens e recusas (60 Frases)

| braço | Cartões | pedidos | tokens entrada | …do cache | tokens saída | cobrado | por Cartão | sem cache (tabela) | recusas na 1ª | sem Cartão no fim | campo ausente | pronúncia inválida | campo trocado |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sem montagem, en | 36 | 39 | 41,683 | 39,368 | 7,183 | $0.0043 | $0.00012 | $0.0078 | 3 | 0 | 0 | 1 | 1 |
| sem montagem, ru | 24 | 24 | 14,953 | 0 | 3,190 | $0.0031 | $0.00013 | $0.0031 | 0 | 0 | 0 | 1 | 0 |
| sem montagem, total | 60 | 63 | 56,636 | 39,368 | 10,373 | $0.0074 | $0.00012 | $0.0109 | 3 | 0 | 0 | 2 | 1 |
| com montagem, en | 36 | 39 | 36,213 | 0 | 4,370 | $0.0058 | $0.00016 | $0.0058 | 3 | 0 | 0 | 4 | 13 |
| com montagem, ru | 24 | 24 | 13,729 | 0 | 2,182 | $0.0025 | $0.00010 | $0.0025 | 0 | 0 | 0 | 0 | 0 |
| com montagem, total | 60 | 63 | 49,942 | 0 | 6,552 | $0.0083 | $0.00014 | $0.0083 | 3 | 0 | 0 | 4 | 13 |

## Cache no russo (24 Cartões, instrução acima de 1.024 tokens)

| braço | instrução | Cartões | tokens entrada | …lidos do cache | …escritos no cache | tokens saída | cobrado | por Cartão | com problema (código) |
|---|---|---|---|---|---|---|---|---|---|
| inteira | longa_fria | 24 | 30,025 | 0 | 29,953 | 3,174 | $0.0053 | $0.00022 | 2 |
| inteira | longa_quente | 24 | 29,929 | 29,424 | 433 | 3,159 | $0.0019 | $0.00008 | 2 |
| montada | longa_fria | 24 | 30,673 | 0 | 30,601 | 2,284 | $0.0050 | $0.00021 | 1 |
| montada | longa_quente | 24 | 30,577 | 30,072 | 433 | 2,180 | $0.0015 | $0.00006 | 0 |

## Juiz forte, instrução v1 da montagem

### Astra, inglês

**Astra**: 36 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 30 | 0 | 6 |
| back | 1 | 33 | 0 | 2 |
| pronuncia | 13 | 8 | 3 | 12 |
| literal | 15 | 9 | 1 | 11 |
| natural | 4 | 28 | 1 | 3 |
| gist | 2 | 25 | 3 | 6 |
| alinhamento | 0 | 30 | 1 | 5 |

Cartões com erro grave (nas duas perguntas): sem montagem 11, com montagem 23. Por campo: sem {'pronuncia': 6, 'gist': 4, 'literal': 2, 'alinhamento': 1, 'natural': 1}; com {'gist': 6, 'literal': 9, 'natural': 4, 'pronuncia': 11, 'back': 1}.

### Astra, russo

**Astra**: 24 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 17 | 7 | 0 |
| pronuncia | 10 | 2 | 6 | 6 |
| literal | 8 | 8 | 2 | 6 |
| natural | 1 | 19 | 1 | 3 |
| gist | 2 | 14 | 2 | 6 |
| alinhamento | 1 | 18 | 0 | 5 |

Cartões com erro grave (nas duas perguntas): sem montagem 20, com montagem 16. Por campo: sem {'pronuncia': 11, 'front': 7, 'gist': 8, 'natural': 2}; com {'gist': 8, 'pronuncia': 14, 'literal': 4}.

### Fable (1 de cada 4 pares)

**Fable**: 15 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 0 | 12 | 3 | 0 |
| back | 0 | 9 | 0 | 0 |
| pronuncia | 12 | 1 | 2 | 0 |
| literal | 8 | 5 | 0 | 2 |
| natural | 5 | 10 | 0 | 0 |
| gist | 1 | 13 | 1 | 0 |
| alinhamento | 5 | 7 | 2 | 1 |

Cartões com erro grave (nas duas perguntas): sem montagem 3, com montagem 8. Por campo: sem {'pronuncia': 3}; com {'natural': 3, 'pronuncia': 7}.

Fable e Astra: mesmo voto em 74 de 99 campos dos pares que os dois julgaram (73 firmes nos dois); lados opostos e firmes em 1.

## Juiz forte, instrução v2 da montagem (inglês), Astra

**Astra**: 7 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 1 | 5 | 0 | 1 |
| back | 1 | 6 | 0 | 0 |
| pronuncia | 2 | 3 | 0 | 2 |
| literal | 1 | 0 | 0 | 6 |
| natural | 0 | 6 | 0 | 1 |
| gist | 1 | 6 | 0 | 0 |
| alinhamento | 0 | 6 | 1 | 0 |

Cartões com erro grave (nas duas perguntas): sem montagem 1, com montagem 3. Por campo: sem {'alinhamento': 1}; com {'front': 1, 'pronuncia': 2, 'back': 1}.

## Juiz forte, instrução v2 da montagem (inglês), Fable

**Fable**: 9 pares com voto válido (cada par perguntado 2x, lados trocados; um campo só conta se as duas respostas concordam, senão é instável).

| campo | melhor sem montagem | iguais | melhor com montagem | instável |
|---|---|---|---|---|
| front | 1 | 8 | 0 | 0 |
| back | 1 | 8 | 0 | 0 |
| pronuncia | 0 | 5 | 1 | 3 |
| literal | 7 | 1 | 0 | 1 |
| natural | 0 | 8 | 0 | 1 |
| gist | 1 | 7 | 0 | 1 |
| alinhamento | 2 | 5 | 1 | 1 |

Cartões com erro grave (nas duas perguntas): sem montagem 2, com montagem 2. Por campo: sem {'pronuncia': 2}; com {'pronuncia': 1, 'back': 1}.

Fable e Astra (v2): mesmo voto em 31 de 49 campos (30 firmes nos dois); lados opostos e firmes em 0.

## Instrução v2 da montagem em inglês (36 Frases)

| braço (inglês) | Cartões | pedidos | tokens entrada | …do cache | tokens saída | cobrado | por Cartão | sem cache (tabela) | recusas na 1ª | sem Cartão no fim | campo ausente | pronúncia inválida | campo trocado |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| sem montagem | 36 | 39 | 41,683 | 39,368 | 7,183 | $0.0043 | $0.00012 | $0.0078 | 3 | 0 | 0 | 1 | 1 |
| com montagem v1 | 36 | 39 | 36,213 | 0 | 4,370 | $0.0058 | $0.00016 | $0.0058 | 3 | 0 | 0 | 4 | 13 |
| com montagem v2 | 36 | 41 | 45,885 | 43,320 | 5,058 | $0.0033 | $0.00009 | $0.0071 | 5 | 1 | 0 | 2 | 0 |
