# Reuso por Idioma e classe

Parte da pesquisa [Reuso de imagens por sentido entre pessoas](../reuso-de-imagens.md) (#1139). O método e os limites estão lá.

## Reuso por Idioma e classe (chave Termo + sentido; 10.000 pessoas, 1,2 milhão de Cartões; com a cauda)

"Média" é a taxa no período todo, contando o começo com o banco vazio; "últimos 30%" é o regime estável.

| Idioma | Classe | Cartões | Frio, média | Frio, últimos 30% | Aquecido, média | Aquecido, últimos 30% |
|---|---|---:|---:|---:|---:|---:|
| en | todas | 1.200.000 | 91,7% | 96,9% | 92,1% | 96,9% |
| en | concreto | 294.822 | 89,9% | 96,7% | 90,5% | 96,7% |
| en | abstrato | 573.024 | 92,3% | 97,6% | 92,9% | 97,6% |
| en | expressão | 65.016 | 89,7% | 95,3% | 89,7% | 95,3% |
| en | cauda | 267.138 | 92,7% | 95,8% | 92,7% | 95,8% |
| ru | todas | 1.200.000 | 92,7% | 96,5% | 92,8% | 96,5% |
| ru | concreto | 265.671 | 97,1% | 99,5% | 97,3% | 99,5% |
| ru | abstrato | 704.669 | 97,9% | 99,7% | 98,1% | 99,7% |
| ru | expressão | 12.028 | 94,5% | 98,5% | 94,5% | 98,5% |
| ru | cauda | 217.632 | 70,1% | 82,4% | 70,1% | 82,4% |

Sem a cauda (só palavras do dicionário), com os mesmos 1,2 milhão de Cartões: en 92,5% / 98,0% (média / últimos 30%), ru 98,0% / 99,8%. A cauda russa é pior que a inglesa em boa parte porque o lematizador não reconhece muitas formas e cada forma vira uma entrada; o 70% é um piso, não uma medida.

O aquecido não tem expressões nem cauda: o preenchimento é só do Iniciante.

### O mesmo, conforme o volume

| Idioma | Pessoas | Cartões | Só dicionário: frio, média | Só dicionário: frio, últimos 30% | Com a cauda: frio, média | Com a cauda: frio, últimos 30% | Com a cauda: aquecido, média | Entradas no banco ao fim |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| en | 100 | 12.000 | 23,9% | 35,1% | 33,5% | 42,1% | 53,1% | 7.984 |
| en | 1.000 | 120.000 | 65,9% | 80,2% | 67,8% | 79,0% | 71,9% | 38.645 |
| en | 10.000 | 1.200.000 | 92,5% | 98,0% | 91,7% | 96,9% | 92,1% | 99.864 |
| en | 100.000 | 12.000.000 | 99,0% | 99,9% | 98,8% | 99,9% | 98,8% | 146.728 |
| ru | 100 | 12.000 | 55,4% | 70,0% | 47,1% | 60,6% | 58,1% | 6.346 |
| ru | 1.000 | 120.000 | 87,1% | 95,4% | 76,8% | 86,0% | 78,2% | 27.874 |
| ru | 10.000 | 1.200.000 | 98,0% | 99,8% | 92,7% | 96,5% | 92,8% | 87.970 |
| ru | 100.000 | 12.000.000 | 99,8% | 100,0% | 98,7% | 99,8% | 98,7% | 156.661 |

Com 100.000 pessoas as classes ficam entre 97,9% (expressão em inglês) e 99,8% (abstrato em russo) na média, e acima de 99,5% nos últimos 30%, menos a cauda russa (94,0% / 99,0%).

O banco aquecido ganha 19 pontos com 100 pessoas em inglês (33,5% para 53,1%), 4 com 1.000, 0,4 com 10.000 e nada com 100.000.
