
## forcada: 20 Cartões

### Custo por etapa

| etapa | chamadas | total | média por Cartão | sem usage real |
| --- | --- | --- | --- | --- |
| texto | 20 | US$ 0.0891 (R$ 0.51) | US$ 0.0045 (R$ 0.03) | 0 |
| texto (nova tentativa) | 2 | US$ 0.0084 (R$ 0.05) | US$ 0.0004 (R$ 0.00) | 0 |
| juiz | 21 | US$ 0.2547 (R$ 1.45) | US$ 0.0127 (R$ 0.07) | 0 |
| juiz (2ª rodada, com a gerada) | 18 | US$ 0.0328 (R$ 0.19) | US$ 0.0016 (R$ 0.01) | 0 |
| imagem_gerada | 18 | US$ 1.1135 (R$ 6.36) | US$ 0.0557 (R$ 0.32) | 0 |
| **total** | 79 | **US$ 1.4985 (R$ 8.56)** | **US$ 0.0749 (R$ 0.43)** |  |

### Projeção pela média por Cartão

| quanto | custo |
| --- | --- |
| 1 Cartão | US$ 0.0749 (R$ 0.43) |
| 10 Cartões | US$ 0.7493 (R$ 4.28) |
| um dia de uso (20 Cartões) | US$ 1.4985 (R$ 8.56) |

### Distribuição por Cartão

- mais barato: US$ 0.0172 (R$ 0.10) (ru-17, как раз)
- do meio (mediana): US$ 0.0721 (R$ 0.41)
- média: US$ 0.0749 (R$ 0.43)

Os 5 mais caros:

| Frase | Termo | classe | custo | motivo |
| --- | --- | --- | --- | --- |
| en-01 | wheelbarrow | concreto | US$ 0.1187 (R$ 0.68) | 2 rodadas de juiz; 26 fotos ao juiz (55.0 MB); imagem gerada xhigh 1024x1024 |
| ru-16 | бить баклуши | expressao | US$ 0.1169 (R$ 0.67) | 2 rodadas de juiz; 26 fotos ao juiz (193.5 MB); imagem gerada xhigh 1024x1024 |
| en-12 | reluctant | abstrato | US$ 0.1124 (R$ 0.64) | 2 rodadas de juiz; 26 fotos ao juiz (31.4 MB); imagem gerada xhigh 1024x1024 |
| en-11 | grudge | abstrato | US$ 0.1089 (R$ 0.62) | 2 pedidos de texto; 3 rodadas de juiz; 50 fotos ao juiz (52.1 MB); imagem gerada xhigh 1024x1024 |
| ru-08 | тоска | abstrato | US$ 0.0762 (R$ 0.44) | 2 rodadas de juiz; 26 fotos ao juiz (69.4 MB); imagem gerada high 1024x1024 |

### Imagem do Cartão

| Idioma | classe | foto real | gerada | pulada | nenhuma | outro |
| --- | --- | --- | --- | --- | --- | --- |
| en | abstrato | 0 | 3 | 0 | 0 | 0 |
| en | concreto | 0 | 3 | 0 | 1 | 0 |
| en | expressao | 0 | 3 | 0 | 0 | 0 |
| ru | abstrato | 0 | 3 | 0 | 0 | 0 |
| ru | concreto | 0 | 4 | 0 | 0 | 0 |
| ru | expressao | 0 | 2 | 0 | 1 | 0 |

Qualidade que a API escolheu (o motor não manda `quality`): xhigh, 1024x1024: 4, high, 1024x1024: 14

### Tempo

| etapa | mediana (s) | pior (s) | vezes |
| --- | --- | --- | --- |
| texto | 2.4 | 125.9 | 20 |
| voz | 0.8 | 1.9 | 20 |
| imagem | 91.0 | 216.3 | 20 |
| chamada: texto | 2.3 | 120.7 | 20 |
| chamada: voz_do_google | 0.4 | 1.0 | 40 |
| chamada: juiz | 19.1 | 49.0 | 21 |
| chamada: imagem_gerada | 26.8 | 84.1 | 18 |
| chamada: juiz (2ª rodada, com a gerada) | 4.0 | 9.6 | 18 |
| chamada: texto (nova tentativa) | 2.2 | 2.7 | 2 |
| Cartão inteiro (Envio) | 95.2 | 229.7 | 20 |

### Cartões que não entraram

nenhum
