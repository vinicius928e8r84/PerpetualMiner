# Colisão de sentido

Parte da pesquisa [Reuso de imagens por sentido entre pessoas](../reuso-de-imagens.md) (#1139). O método e os limites estão lá.

## Colisão de sentido: quanto reuso some ao separar por sentido

"Colisão" é a fração dos acertos de um banco **só por Termo** em que a imagem guardada é de **outro sentido** do mesmo Termo (homônimo, o mesmo Termo em outro uso). Contei só as palavras do dicionário; as da cauda têm um sentido só. Banco começando vazio, média do período.

| Idioma | Pessoas | Classe | Chave só o Termo: acerta | …e é o sentido certo | **Colisão** | Colisão com Termo + classe gramatical | Chave Termo + sentido: acerta | **Reuso que some ao separar por sentido** |
|---|---:|---|---:|---:|---:|---:|---:|---:|
| en | 1.000 | todas | 87,5% | 27,4% | **68,7%** | 61,8% | 65,9% | **24,7%** |
| en | 10.000 | todas | 97,9% | 32,6% | **66,7%** | 59,4% | 92,5% | **5,5%** |
| en | 10.000 | concreto | 98,1% | 26,5% | 73,0% | 66,5% | 91,4% | 6,9% |
| en | 10.000 | abstrato | 98,2% | 31,6% | 67,8% | 59,5% | 93,2% | 5,1% |
| en | 10.000 | expressão | 94,8% | 64,6% | 31,8% | 29,4% | 92,0% | 2,9% |
| en | 100.000 | todas | 99,7% | 33,1% | 66,8% | 59,2% | 99,0% | 0,7% |
| ru | 1.000 | todas | 91,9% | 60,6% | **34,1%** | 32,7% | 87,1% | **5,2%** |
| ru | 10.000 | todas | 98,9% | 66,3% | **32,9%** | 31,5% | 98,0% | **0,9%** |
| ru | 10.000 | concreto | 98,8% | 63,1% | 36,1% | 35,9% | 97,6% | 1,2% |
| ru | 10.000 | abstrato | 99,0% | 67,3% | 32,0% | 30,1% | 98,2% | 0,8% |
| ru | 10.000 | expressão | 96,1% | 83,6% | 13,0% | 10,7% | 95,4% | 0,8% |
| ru | 100.000 | todas | 99,9% | 67,1% | 32,9% | 31,6% | 99,8% | 0,1% |

- **A colisão é grande e não depende do volume** (67% em inglês, 33% em russo): ela é uma propriedade das palavras, não do banco. Só separar por sentido a resolve.
- **Termo + classe gramatical não basta:** tira só 7 pontos de colisão em inglês e 1,4 em russo, porque a maioria dos sentidos de uma palavra tem a mesma classe gramatical (`bank`, substantivo, em dois sentidos).
- **O que se perde ao separar é reuso que chega depois:** cada sentido precisa ser pago uma vez. Com 1.000 pessoas isso é 25% do reuso em inglês; com 10.000, 5,5%; com 100.000, 0,7%.
- **Expressões colidem menos** (32% em inglês, 13% em russo), porque uma expressão tem menos sentidos que uma palavra solta.
- A colisão em inglês é maior que a em russo em parte porque o Wiktionary em inglês lista mais sentidos finos para as palavras inglesas que para as russas. **Nem todo sentido do dicionário pede uma imagem diferente** (os sentidos abstratos de `run` ou `get`), então a colisão em inglês é um teto, e o "reuso que some" também. Se um juiz agrupar sentidos que pedem a mesma imagem, o banco reusa mais.
- **O custo de achar o sentido** do Termo na Frase (um pedido só de texto, estimado em US$ 0,00001 por Cartão no plano Fable) não foi medido aqui e está na conta de [quanto o banco precisa atender](custo-fixo-e-meta.md).
