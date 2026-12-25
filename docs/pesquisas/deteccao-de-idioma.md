# Detecção do Idioma de uma linha de legenda (#1189)

`identificarIdioma(texto, declarado)` em `lib/idioma.js` diz o Idioma de uma linha ou responde "incerto" (`null`). É código, sem modelo pago e sem chamada de rede. Medido em 2026-12-25.

## Como decide

1. A escrita decide o que ela pode: kana é Japonês, hangul é Coreano, e Han sem kana é Chinês a partir de 4 caracteres (menos que isso só com o idioma declarado).
2. Em cirílico, `ы ъ э ё` é Russo e `і ї є ґ` é Ucraniano.
3. O resto, em latino ou cirílico, é comparado com os 400 trigramas de letras mais comuns de 13 Idiomas (`lib/trigramas-dos-idiomas.js`). O primeiro só vale com vantagem clara sobre o segundo.
4. Sem vantagem clara, vale o idioma declarado pela faixa de legenda, se o texto não o contradiz; senão, incerto.

## Como foi medido

- Conjunto: frases do [Tatoeba](https://tatoeba.org/en/downloads) (CC BY 2.0 FR), um arquivo `<idioma>_sentences.tsv` por Idioma, baixado em 2026-12-24 e 2026-12-25 de `https://downloads.tatoeba.org/exports/per_language/`. Só frases de até 80 caracteres.
- Os trigramas e os limiares saíram das frases de número **par**; todos os acertos abaixo são das frases de número **ímpar**, em amostra de até 3.000 por Idioma.
- Para repetir: `node scripts/medir-deteccao-de-idioma.js modelo <pasta>` refaz os trigramas e `... medir <pasta>` imprime as tabelas.

**Certo** é o Idioma correto, **Incerto** é a resposta "não sei" e **Errado** é outro Idioma dito com certeza. "Com o declarado" supõe que o site informa o idioma certo.

| Idioma | Frases | Certo | Incerto | Errado | Certo com o declarado | Errado com o declarado |
|---|---|---|---|---|---|---|
| en | 3000 | 93.7% | 5.8% | 0.5% | 99.2% | 0.5% |
| fr | 3000 | 93.2% | 6.5% | 0.3% | 99.6% | 0.3% |
| es | 3000 | 80.5% | 19.1% | 0.4% | 99.4% | 0.4% |
| it | 3000 | 87.3% | 12.3% | 0.4% | 99.2% | 0.4% |
| pt | 3000 | 86.4% | 13.3% | 0.2% | 99.6% | 0.2% |
| de | 3000 | 95.2% | 4.5% | 0.3% | 99.3% | 0.3% |
| nl | 3000 | 92.8% | 6.7% | 0.5% | 99.1% | 0.5% |
| pl | 3000 | 87.3% | 12.6% | 0.1% | 99.4% | 0.1% |
| tr | 3000 | 86.1% | 13.4% | 0.5% | 98.3% | 0.5% |
| sv | 3000 | 92.4% | 7.3% | 0.3% | 99.4% | 0.3% |
| id | 3000 | 97.1% | 2.8% | 0.1% | 99.7% | 0.1% |
| ru | 3000 | 89.0% | 10.8% | 0.2% | 99.8% | 0.2% |
| uk | 3000 | 91.2% | 8.4% | 0.4% | 99.6% | 0.4% |
| ja | 3000 | 100.0% | 0.0% | 0.0% | 100.0% | 0.0% |
| zh | 3000 | 97.3% | 2.7% | 0.0% | 100.0% | 0.0% |
| ko | 3000 | 100.0% | 0.0% | 0.0% | 100.0% | 0.0% |

| Linhas de 1 ou 2 palavras | Frases | Certo | Incerto | Errado |
|---|---|---|---|---|
| en | 1000 | 36.1% | 61.0% | 2.9% |
| fr | 1000 | 48.2% | 49.7% | 2.1% |
| es | 1000 | 27.0% | 71.3% | 1.7% |
| it | 1000 | 43.0% | 55.7% | 1.3% |
| pt | 1000 | 34.3% | 63.6% | 2.1% |
| de | 1000 | 46.8% | 51.8% | 1.4% |
| nl | 1000 | 46.6% | 50.5% | 2.9% |
| pl | 1000 | 71.6% | 28.2% | 0.2% |
| tr | 1000 | 65.2% | 33.7% | 1.1% |
| sv | 941 | 48.1% | 51.2% | 0.6% |
| id | 969 | 77.3% | 22.2% | 0.5% |
| ru | 1000 | 56.5% | 42.7% | 0.8% |
| uk | 1000 | 63.3% | 36.1% | 0.6% |
| ko | 1000 | 100.0% | 0.0% | 0.0% |

| Idioma sem modelo | Frases | Incerto | Dito Inglês | Dito Russo | Dito outro Idioma |
|---|---|---|---|---|---|
| dan | 3000 | 49.8% | 0.7% | 0.0% | 49.5% |
| ron | 3000 | 85.6% | 0.3% | 0.0% | 14.1% |
| fin | 3000 | 89.7% | 0.1% | 0.0% | 10.2% |
| hun | 3000 | 95.4% | 0.2% | 0.0% | 4.5% |
| ces | 3000 | 92.1% | 0.2% | 0.0% | 7.7% |
| cat | 3000 | 65.1% | 0.3% | 0.0% | 34.6% |
| vie | 3000 | 99.4% | 0.2% | 0.0% | 0.4% |

A última tabela são Idiomas para os quais não há trigramas. Eles quase nunca saem como Inglês ou Russo (os dois que a extensão grava hoje), mas Dinamarquês e Catalão saem muitas vezes como um vizinho (Sueco, Espanhol, Italiano).

## O que a medida não diz

- Frase do Tatoeba não é fala de legenda: não há gíria de player, nome de personagem repetido, linha cortada ao meio nem duas falas juntas.
- Linha de uma ou duas palavras fica incerta na maioria das vezes. O que a Mineração automática faz com ela está em Linha incerta.
- O idioma declarado só chega hoje pela faixa nativa (`<track>`). Os leitores do YouTube, da Netflix, do Max, do Prime Video e do Kinopoisk leem o texto da tela e não o informam.

## Linha incerta

Na Mineração automática a linha incerta só segue o Idioma da última linha certa do mesmo vídeo quando é curta: não tem letra fora do alfabeto daquele Idioma (a-z no Inglês) e tem uma palavra, ou até seis palavras parecidas com ele. A faixa nativa que declara o idioma dispensa essa herança.

Medido em 533 legendas em inglês do Wikimedia Commons (espaço `TimedText`, arquivos `.webm.en.srt` com 20 falas ou mais, metade ou mais delas certas), 114.999 falas, lidas em 25/12/2026:

- **Começo do vídeo**, antes da primeira fala certa, quando ainda não há o que herdar: em média 0,38 fala por vídeo deixa de ser mandada (0,23 de até três palavras). Em 73% dos vídeos nenhuma, em 90% no máximo uma, no pior vídeo seis.
- **Vídeo inteiro**: 5,2% das falas não são mandadas, e 8,6% das de até seis palavras. Herdando qualquer linha incerta seriam 1,8%.

Antes desta detecção todas essas falas eram mandadas como Inglês. O que a herança deixa passar de outro Idioma, sobre as frases ímpares do Tatoeba e supondo que a fala certa anterior foi em inglês:

| Idioma | rom | fin | hun | ces | vie | dan | cat |
|---|---|---|---|---|---|---|---|
| Passa como Inglês | 2,4% | 3,6% | 2,0% | 1,2% | 0,0% | 4,9% | 3,3% |
| Passaria herdando tudo | 85,6% | 89,7% | 95,4% | 92,1% | 99,4% | 49,8% | 65,1% |

## Onde isto já vale e onde ainda não

- **Vale:** a Mineração automática só manda a linha cujo Idioma identificado é o que seria gravado (Inglês ou Russo).
- **Ainda não:** minerar no clique ou no atalho continua gravando como Inglês toda linha latina, e a leitura da legenda continua descartando Japonês, Chinês e Coreano. Os dois dependem de a Frase poder ter outro Idioma, e de decidir o que a pessoa vê quando o Idioma não é aceito.
