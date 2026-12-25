# Detecção do Idioma de uma linha de legenda (#1189)

`identificarIdioma(texto, declarado)` em `lib/idioma.js` diz o Idioma de uma linha ou responde "incerto" (`null`). É código, sem modelo pago e sem chamada de rede. Medido em 2026-12-25.

## Como decide

1. A escrita decide o que ela pode: kana é Japonês, hangul é Coreano, e Han sem kana é Chinês a partir de 4 caracteres (menos que isso só com o idioma declarado). Ela só decide quando é pelo menos metade das letras, ou são duas ou mais letras ao lado de no máximo uma palavra de outra escrita; senão a linha é julgada pelo resto.
2. Em cirílico, `ы ъ э ё` é Russo e `і ї є ґ` é Ucraniano.
3. O resto, em latino ou cirílico, é comparado com os 400 trigramas de letras mais comuns de 13 Idiomas (`lib/trigramas-dos-idiomas.js`). O primeiro só vale com vantagem clara sobre o segundo. Uma linha só com letras de a a z só sai do Inglês com a margem larga, a mesma que contraria o Idioma do vídeo.
4. Sem vantagem clara, vale o idioma declarado pela faixa de legenda, se o texto não o contradiz; senão, incerto.

## Como foi medido

- Conjunto: frases do [Tatoeba](https://tatoeba.org/en/downloads) (CC BY 2.0 FR), um arquivo `<idioma>_sentences.tsv` por Idioma, baixado em 2026-12-24 e 2026-12-25 de `https://downloads.tatoeba.org/exports/per_language/`. Só frases de até 80 caracteres.
- Os trigramas e os limiares saíram das frases de número **par**; todos os acertos abaixo são das frases de número **ímpar**, em amostra de até 3.000 por Idioma.
- Para repetir: `node scripts/medir-deteccao-de-idioma.js modelo <pasta>` refaz os trigramas e `... medir <pasta>` imprime as tabelas.

**Certo** é o Idioma correto, **Incerto** é a resposta "não sei" e **Errado** é outro Idioma dito com certeza. "Com o declarado" supõe que o site informa o idioma certo.

| Idioma | Frases | Certo | Incerto | Errado | Certo com o declarado | Errado com o declarado |
|---|---|---|---|---|---|---|
| en | 3000 | 93.7% | 6.2% | 0.1% | 99.9% | 0.1% |
| fr | 3000 | 92.3% | 7.4% | 0.3% | 99.6% | 0.3% |
| es | 3000 | 79.7% | 19.9% | 0.4% | 99.4% | 0.4% |
| it | 3000 | 85.6% | 14.0% | 0.4% | 99.2% | 0.4% |
| pt | 3000 | 85.7% | 14.1% | 0.2% | 99.6% | 0.2% |
| de | 3000 | 93.6% | 6.3% | 0.1% | 99.3% | 0.1% |
| nl | 3000 | 88.9% | 10.6% | 0.4% | 99.1% | 0.4% |
| pl | 3000 | 86.9% | 13.1% | 0.1% | 99.4% | 0.1% |
| tr | 3000 | 85.7% | 13.9% | 0.4% | 98.3% | 0.4% |
| sv | 3000 | 91.4% | 8.4% | 0.3% | 99.4% | 0.3% |
| id | 3000 | 96.0% | 3.9% | 0.1% | 99.7% | 0.1% |
| ru | 3000 | 89.0% | 10.8% | 0.2% | 99.8% | 0.2% |
| uk | 3000 | 91.2% | 8.4% | 0.4% | 99.6% | 0.4% |
| ja | 3000 | 100.0% | 0.0% | 0.0% | 100.0% | 0.0% |
| zh | 3000 | 97.3% | 2.7% | 0.0% | 99.9% | 0.0% |
| ko | 3000 | 99.9% | 0.1% | 0.0% | 99.9% | 0.0% |

| Linhas de 1 ou 2 palavras | Frases | Certo | Incerto | Errado |
|---|---|---|---|---|
| en | 1000 | 36.1% | 63.0% | 0.9% |
| fr | 1000 | 41.0% | 57.5% | 1.5% |
| es | 1000 | 24.7% | 74.2% | 1.1% |
| it | 1000 | 38.3% | 60.7% | 1.0% |
| pt | 1000 | 30.6% | 67.7% | 1.7% |
| de | 1000 | 41.4% | 57.8% | 0.8% |
| nl | 1000 | 35.4% | 62.7% | 1.9% |
| pl | 1000 | 68.8% | 31.0% | 0.2% |
| tr | 1000 | 64.2% | 34.8% | 1.0% |
| sv | 941 | 43.9% | 55.5% | 0.6% |
| id | 969 | 71.4% | 28.2% | 0.4% |
| ru | 1000 | 56.5% | 42.7% | 0.8% |
| uk | 1000 | 63.3% | 36.1% | 0.6% |
| ko | 1000 | 100.0% | 0.0% | 0.0% |

| Idioma sem modelo | Frases | Incerto | Dito Inglês | Dito Russo | Dito outro Idioma |
|---|---|---|---|---|---|
| dan | 3000 | 54.7% | 0.7% | 0.0% | 44.6% |
| ron | 3000 | 86.4% | 0.3% | 0.0% | 13.3% |
| fin | 3000 | 91.3% | 0.1% | 0.0% | 8.6% |
| hun | 3000 | 95.8% | 0.2% | 0.0% | 4.1% |
| ces | 3000 | 92.5% | 0.2% | 0.0% | 7.3% |
| cat | 3000 | 66.5% | 0.3% | 0.0% | 33.2% |
| vie | 3000 | 99.4% | 0.2% | 0.0% | 0.4% |

A última tabela são Idiomas para os quais não há trigramas. Eles quase nunca saem como Inglês ou Russo (os dois que a extensão grava hoje), mas Dinamarquês e Catalão saem muitas vezes como um vizinho (Sueco, Espanhol, Italiano).

### Inglês que sai como outro Idioma

Só pelo texto (seleção, menu de contexto e a primeira linha clicada de um vídeo), sobre as frases ímpares do Tatoeba com até 80 caracteres:

| Palavras | Frases | Dito outro Idioma |
|---|---|---|
| 1 ou 2 | 4082 | 0,59% |
| 3 ou 4 | 20000 | 0,27% |
| 5 a 8 | 20000 | 0,02% |
| qualquer quantidade | 20000 | 0,06% |

Não é zero: antes dos dez Idiomas, todas eram gravadas como Inglês. A Frase que sair errada volta a Inglês quando a pessoa edita o texto e o texto novo é claramente inglês.

## O que a medida não diz

- Frase do Tatoeba não é fala de legenda: não há gíria de player, nome de personagem repetido, linha cortada ao meio nem duas falas juntas.
- Linha de uma ou duas palavras fica incerta na maioria das vezes. O que a Mineração automática faz com ela está em Linha incerta.
- O idioma declarado só chega hoje pela faixa nativa (`<track>`). Os leitores do YouTube, da Netflix, do Max, do Prime Video e do Kinopoisk leem o texto da tela e não o informam.

## Linha incerta

Na Mineração automática o Idioma dominante do vídeo decide a dúvida: é o Idioma de pelo menos metade das últimas sete linhas certas. Uma linha que ficou incerta, ou que foi identificada como outro Idioma sozinha, segue o dominante. Ela fica de fora quando:

- tem letra fora do alfabeto do dominante (a-z no Inglês, а-я e ё no Russo);
- tem três palavras ou mais e a nota de outro Idioma passa a do dominante por larga margem;
- é incerta e a linha anterior ficou de fora;
- a faixa nativa declara outro idioma.

Sem nenhuma linha certa ainda, vale o idioma declarado; sem ele, a linha incerta não é mandada. A regra usa só as linhas anteriores, porque a legenda chega ao vivo.

Medido em 533 legendas em inglês do Wikimedia Commons (espaço `TimedText`, arquivos `.webm.en.srt` com 20 falas ou mais, metade ou mais delas certas), 109.882 falas com pelo menos duas letras fora de colchetes, parênteses e trechos entre notas musicais, lidas em 25/12/2026:

- **Falas em inglês não mandadas:** 0,86%. Com a faixa declarando inglês, 0,43%.
- **Começo do vídeo,** antes da primeira fala mandada: em média 0,39 fala por vídeo.

O que passa como Inglês de outro Idioma, sobre as frases ímpares do Tatoeba:

| Idioma | fra | spa | ita | por | deu | nld | ron | fin | ces | dan | cat | vie |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Fala solta no meio do inglês | 2,7% | 4,7% | 6,3% | 3,7% | 3,5% | 7,5% | 9,2% | 20,2% | 4,0% | 23,0% | 16,7% | 0,5% |
| Cinco falas seguidas no meio do inglês | 1,0% | 2,2% | 2,0% | 0,3% | 0,8% | 2,0% | 2,7% | 4,7% | 0,8% | 8,7% | 5,3% | 0,3% |
| Vídeo inteiro no outro Idioma | 0,0% | 0,3% | 0,0% | 0,0% | 0,2% | 0,0% | 1,0% | 0,5% | 0,0% | 1,0% | 0,2% | 0,3% |

A fala estrangeira solta passa mais do que passaria se cada linha fosse julgada sozinha. É o preço de não perder a fala em inglês que os trigramas confundem, como um título em maiúsculas.

## Onde isto já vale e onde ainda não

- **Vale:** a Mineração automática só manda a linha cujo Idioma, identificado ou herdado do vídeo como em Linha incerta, é o que seria gravado (Inglês ou Russo).
- **Vale:** minerar no clique, no atalho ou no menu de contexto grava qualquer dos dez Idiomas. A linha em dúvida segue o Inglês ou o Russo das legendas já mineradas no mesmo vídeo; sem isso, a Frase é gravada como Inglês ou Russo, pelo alfabeto, com a marca `idiomaIncerto`, e o aviso na página não mostra sigla.
- **Vale:** a legenda em Japonês, Chinês e Coreano é lida em qualquer site, mas só quando nenhum outro texto seria lido.
- **Ainda não:** a frase digitada no popup ou no Painel e a frase da foto continuam gravadas como Inglês ou Russo, pelo alfabeto. O que a pessoa vê quando o Idioma é incerto, e como corrige, está na #1237.
