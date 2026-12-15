# Custo fixo do banco e quanto ele precisa atender

Parte da pesquisa [Reuso de imagens por sentido entre pessoas](../reuso-de-imagens.md) (#1139). O método e os limites estão lá.

## Custo fixo: encher o banco com o vocabulário do Iniciante

Entradas a preencher: o que o Iniciante mina. São as formas das 1.500 primeiras palavras da lista (inglês: a–z com 3 letras ou mais; russo: а–яё com 2 ou mais), reduzidas ao lema: **1.191 lemas em inglês, 789 em russo.** Para cada lema, cada sentido até cobrir 90% do uso, no máximo 5: **5.332 entradas em inglês, 1.851 em russo.** Só o sentido principal seria 1.191 e 789.

Preço por entrada: imagem (US$ 0,0573 hoje, US$ 0,0050 a barata dos planos Fable e Astra) + juiz (US$ 0,00021, o do Jev com 24 fotos, como teto) + achar o sentido (US$ 0,00001). "Tudo gerado" é o teto; "1/3 gera" supõe que 2 em cada 3 entradas saem de uma foto achada e aprovada, sem imagem gerada (o 1/3 é o do plano Fable; o número real é o do item "quando gerar" da busca de foto, ainda não publicado).

| Banco | Entradas | Imagem de hoje, tudo gerado | Imagem de hoje, 1/3 gera | Imagem barata, tudo gerado | Imagem barata, 1/3 gera |
|---|---:|---:|---:|---:|---:|
| en, sentidos até 90% | 5.332 | US$ 306,70 | US$ 103,01 | US$ 27,83 | US$ 10,06 |
| en, só o principal | 1.191 | US$ 68,51 | US$ 23,01 | US$ 6,22 | US$ 2,25 |
| ru, sentidos até 90% | 1.851 | US$ 106,47 | US$ 35,76 | US$ 9,66 | US$ 3,49 |
| ru, só o principal | 789 | US$ 45,38 | US$ 15,24 | US$ 4,12 | US$ 1,49 |

**Dividido por quantos Cartões** (sentidos até 90%, tudo gerado, US$ por Cartão; a meta do Cartão inteiro é US$ 0,000062):

| Banco e imagem | 100 mil Cartões | 1 milhão | 10 milhões | 100 milhões |
|---|---:|---:|---:|---:|
| en, imagem de hoje | 0,00307 | 0,00031 | 0,000031 | 0,0000031 |
| en, imagem barata | 0,00028 | 0,000028 | 0,0000028 | 0,00000028 |
| ru, imagem de hoje | 0,00106 | 0,00011 | 0,000011 | 0,0000011 |
| ru, imagem barata | 0,000097 | 0,0000097 | 0,00000097 | 0,000000097 |

Para o custo fixo cair a 10% da meta (US$ 0,0000062 por Cartão) são necessários **49 milhões de Cartões com a imagem de hoje** (inglês; 17 milhões em russo) e **4,5 milhões com a barata** (1,6 milhão em russo). Com a imagem de hoje, o custo fixo de encher de antemão só some no volume de dezenas de milhões de Cartões; com a barata, de alguns milhões.

**Mas preencher de antemão quase não compensa:** o banco frio se enche sozinho com o primeiro Cartão que pede cada sentido, e esse custo já está em "(1 − taxa de acerto) × (juiz + imagem)". O aquecido muda só **quando** se paga, e paga entradas que talvez ninguém peça (nas tabelas de reuso, o ganho com 10.000 pessoas foi 0,4 ponto, cerca de 5 mil Cartões a mais atendidos por 5.332 entradas: cerca de um Cartão por entrada). Só vale para a primeira onda de pessoas, quando a primeira impressão importa.

O custo de todas as faltas, em 12 milhões de Cartões: ~147 mil entradas em inglês e ~157 mil em russo. Com 1/3 gerando, são US$ 2.835 e US$ 3.027 com a imagem de hoje, US$ 276 e US$ 295 com a barata, ou US$ 0,00024 e US$ 0,00025 por Cartão com a imagem de hoje, US$ 0,000023 e US$ 0,000025 com a barata.

## Quanto o banco precisa atender para fechar a meta

Custo médio por Cartão = texto + achar o sentido + **(1 − H)** × [juiz + **g** × imagem] + custo fixo ÷ Cartões, em que H é a taxa de acerto do banco e g é a fração das faltas que gera imagem (as outras saem de foto). A fórmula é a do plano Fable. O Cartão de hoje custa cerca de US$ 0,062 (valor dos planos Fable e Astra; a meta de 1.000x é US$ 0,000062). Peças: juiz do Jev US$ 0,00021 (24 fotos), achar o sentido US$ 0,00001, imagem US$ 0,0573 hoje e US$ 0,0050 a barata (FLUX.2 klein 4B, que **ainda não passou** na régua).

**H mínimo para cada corte, sem custo fixo:**

| Texto (US$ por Cartão) | Imagem | g | 1.000x | 500x | 300x | 100x |
|---|---|---|---:|---:|---:|---:|
| `qwen3.7-flash`, 0,00004 (plano Fable; não passou na régua) | hoje | 1/3 | 99,94% | 99,62% | 99,19% | 97,04% |
| | hoje | 5% | 99,60% | 97,58% | 94,89% | 81,41% |
| | barata | 1/3 | 99,35% | 96,04% | 91,62% | 69,54% |
| | barata | 5% | 97,36% | 83,84% | 65,82% | 0% |
| `gpt-6-luna` enxuta, 0,000112 em inglês (0,000129 em russo; medido na #1045) | hoje | 1/3 | impossível | impossível | 99,61% | 97,46% |
| | hoje | 5% | impossível | impossível | 97,53% | 84,05% |
| | barata | 1/3 | impossível | impossível | 95,95% | 73,87% |
| | barata | 5% | impossível | impossível | 83,49% | 0% |

"Impossível" é o texto sozinho (mais o sentido) já custar mais que a meta: com o `gpt-6-luna` o Cartão inteiro tem teto de **510x**, mesmo com banco perfeito. "0%" é o corte que o texto sozinho já dá.

**Quanto corta com o banco servindo H** (g = 1/3; entre parênteses g = 10%):

| Texto, imagem | 92% | 95% | 97% | 99% | 99,5% | 99,9% | 100% |
|---|---:|---:|---:|---:|---:|---:|---:|
| `qwen3.7-flash`, imagem de hoje | 39x (118x) | 61x (179x) | 99x (272x) | 256x (568x) | 424x (780x) | 897x (1.111x) | 1.243x |
| `qwen3.7-flash`, imagem barata | 311x (582x) | 432x (727x) | 585x (872x) | 904x (1.089x) | 1.047x (1.161x) | 1.198x (1.226x) | 1.243x |
| `gpt-6-luna`, imagem de hoje | 37x (104x) | 57x (148x) | 89x (207x) | 197x (343x) | 284x (410x) | 440x (486x) | 510x |
| `gpt-6-luna`, imagem barata | 228x (348x) | 288x (395x) | 349x (434x) | 442x (482x) | 473x (495x) | 502x (507x) | 510x |

Lendo contra a simulação:

- **Com a imagem de hoje, o banco precisa servir mais de 99,6% para 1.000x** (qwen, g de 5% a 1/3) e 99,2% (qwen) ou 99,6% (luna) para 300x, com g = 1/3. A simulação só chega lá no regime estável com 12 milhões de Cartões (99,8% a 99,9%); com 1,2 milhão e 97% o Cartão corta **89x (luna) a 99x (qwen)** com g = 1/3, ou **207x a 272x** se só 1 em 10 faltas gerar imagem.
- **Com a imagem barata, o banco precisa servir de 97,4% a 99,4%** para 1.000x (qwen) e 83% a 96% para 300x (luna). Com 1,2 milhão de Cartões em regime estável (97%) o corte é 349x (luna) a 585x (qwen) com g = 1/3, e 434x a 872x com g = 10%.
- **Se o texto for o `gpt-6-luna`, o 1.000x não existe, com ou sem banco.** O que o banco entrega é chegar perto do teto do texto: 442x com a imagem barata e 99% de acerto.
- **A imagem barata vale mais que 2 pontos de banco:** passar de 97% para 99% de acerto com a imagem de hoje (g = 1/3) vale 99x → 256x; trocar para a imagem barata a 97% dá 585x.
