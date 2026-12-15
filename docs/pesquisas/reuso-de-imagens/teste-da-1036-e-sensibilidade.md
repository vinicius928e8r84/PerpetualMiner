# O conjunto de teste da #1036 e a sensibilidade

Parte da pesquisa [Reuso de imagens por sentido entre pessoas](../reuso-de-imagens.md) (#1139). O método e os limites estão lá.

## O conjunto de teste da #1036

As 60 Frases do conjunto (36 en, 24 ru) foram escritas para exercitar o texto do Cartão, com Termos de propósito variados e vários raros. Para cada Termo contei os Cartões que a simulação gerou com ele ("eventos") e calculei o reuso esperado com a forma dos sentidos do SemCor (1 menos os sentidos distintos vistos ÷ eventos):

| Idioma e classe | Termos | Sem nenhum Cartão com 1,2 milhão | Mediana de eventos, 1,2 milhão de Cartões | Mediana de eventos, 12 milhões | Reuso esperado do Termo, 1,2 milhão | Reuso esperado do Termo, 12 milhões |
|---|---:|---:|---:|---:|---:|---:|
| en concreto | 12 | 0 | 14 | 134 | 63% | 91,5% |
| en abstrato | 12 | 1 | 25 | 276 | 75% | 97,7% |
| en expressão | 12 | 4 | 1 | 12 | 27% | 55% |
| ru concreto | 8 | 5 | 0 | 0 | 26% | 36% |
| ru abstrato | 8 | 0 | 53 | 633 | 93% | 99,4% |
| ru expressão | 8 | 5 | 0 | 6 | 24% | 48% |

(É a média por Termo. Ponderada pelo número de eventos, o reuso esperado fica em 81–98% com 1,2 milhão de Cartões e em 97–99,8% com 12 milhões, porque os poucos Termos frequentes dominam a conta.) Os Termos raros do conjunto (`сугроб`, `подоконник`, `вешать нос`, `a piece of cake`) quase nunca aparecem em legenda: **15 dos 60 não tiveram nenhum Cartão com 1,2 milhão** (5 em inglês, 10 em russo), e ainda 12 com 12 milhões (3 e 9). Para essas palavras o primeiro Cartão sempre paga o juiz e a imagem, e o reuso só vem com muito uso. O conjunto serve para medir qualidade, não para medir o banco.

## Sensibilidade

Todas com a cauda, 10.000 pessoas, banco frio (média do período e últimos 30%), a menos que diga o contrário.

| O que mudou | Idioma | Cartões | Frio, média | Frio, últimos 30% | Colisão com chave só no Termo | Reuso que some ao separar por sentido |
|---|---|---:|---:|---:|---:|---:|
| referência | en | 1,2 mi | 91,7% | 96,9% | 54,3% | 4,9% |
| referência | ru | 1,2 mi | 92,7% | 96,5% | 28,7% | 0,9% |
| 30 Cartões por pessoa | en | 300 mil | 81,1% | 90,3% | 52,2% | 11,5% |
| 30 Cartões por pessoa | ru | 300 mil | 84,8% | 91,1% | 31,1% | 2,7% |
| 500 Cartões por pessoa | en | 5,0 mi | 97,2% | 99,5% | 57,1% | 1,6% |
| 500 Cartões por pessoa | ru | 4,8 mi | 97,1% | 99,1% | 27,5% | 0,3% |
| todos os trechos igualmente vistos | en | 1,2 mi | 91,0% | 96,6% | 54,9% | 5,2% |
| poucos trechos dominam (expoente 1,2) | en | 1,2 mi | 93,4% | 97,4% | 53,9% | 4,1% |
| só 500 trechos | en | 1,2 mi | 93,4% | 98,0% | 53,8% | 4,4% |
| 30% de expressões nas frases que têm uma | en | 1,2 mi | 91,9% | 96,8% | 53,8% | 4,8% |
| sentidos igualmente prováveis | en | 1,2 mi | 91,0% | 96,9% | 61,6% | 5,6% |
| um sentido domina (90%) | en | 1,2 mi | 93,8% | 97,0% | 14,1% | 2,8% |
| um sentido domina (90%) | ru | 1,2 mi | 92,9% | 96,5% | 9,9% | 0,7% |
| 20% Iniciante, 40% Intermediário, 40% Avançado | en | 1,2 mi | 90,9% | 96,9% | 44,2% | 5,4% |
| só Iniciantes | en | 1,2 mi | 98,8% | 100,0% | 77,9% | 1,1% |
| só Iniciantes | ru | 1,2 mi | 99,8% | 100,0% | 35,8% | 0,1% |

(O russo das outras linhas de popularidade, expressões e mistura dá o mesmo que a referência, com diferença de até 3 pontos: a popularidade e o número de trechos mudam pouco; "só 500 trechos" chega a 95,6%.)

- **O que mais mexe é o número de Cartões**, não a forma da popularidade nem o Nível. Poucos trechos ou muitos dão a mesma taxa (as palavras vêm da língua, não do trecho).
- **O Iniciante reusa mais que todo mundo** (99% a 100%) porque tem poucas palavras. Mas é onde a colisão é maior (78% em inglês): as palavras mais comuns são as mais polissêmicas.
- **A distribuição dos sentidos é a hipótese que mais mexe na colisão** (14% a 62% em inglês), mas quase não mexe na taxa final do banco por sentido (dentro de 3 pontos).
