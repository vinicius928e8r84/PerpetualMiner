# Protótipo: benchmark da foto (#1043)

**Supõe as recomendações ★ de #1041 (a régua) e o conjunto de teste da #1036, ainda sem resposta do dono.**

Protótipo descartável do mapa #1035. Fica só nesta branch `prototype/benchmark-da-foto`; não entra na main e não tem PR.

## Abrir

Abra `pagina.html` no navegador (com internet: as fotos carregam direto do Openverse e do Wikimedia Commons).

A página mostra, para cada Termo do conjunto de teste, uma fileira de fotos por busca. As fileiras vêm embaralhadas e sem nome; a caixa "Mostrar o nome de cada busca" revela.

## O que rodou (tudo grátis, sem chave, sem conta)

| Busca | O que é |
|---|---|
| Openverse como hoje | A linha de base: a consulta de cena e as variações que o motor faz dela (`engine/image_queries.py`), 8 fotos por consulta, até 24, sem filtro. Aqui só as 3 primeiras variações das até 8 do motor: cada pedido ao Openverse levou cerca de 10 s. |
| Openverse + filtro pelas etiquetas | Só fotografia; passa quem tem a etiqueta do conceito (de máquina com confiança ≥ 0,9, ou posta por uma pessoa). |
| Commons pelo conceito (P180) | Arquivos do Wikimedia Commons marcados como "mostra este conceito" do Wikidata. |
| Imagem principal (P18) | A foto que a comunidade escolheu para o conceito no Wikidata. |

Miniaturas: 600 px no Openverse; 500 px no Commons (ele só serve larguras padrão: pedir 600 devolve 960).

## O que saiu (60 Frases, rodado em 2026-12-10, gasto US$ 0)

| Busca | Cartões sem nenhuma foto | concretos | abstratos | expressões | Fotos ao juiz, média por Cartão |
|---|---|---|---|---|---|
| Openverse como hoje | 2 de 60 | 0 de 20 | 1 de 20 | 1 de 20 | 13,4 |
| Openverse + filtro pelas etiquetas | 44 de 60 | 12 de 20 | 16 de 20 | 16 de 20 | 0,9 |
| Commons pelo conceito (P180) | 31 de 60 | 1 de 20 | 11 de 20 | 19 de 20 | 3,1 |
| Imagem principal (P18) | 36 de 60 | 2 de 20 | 15 de 20 | 19 de 20 | 0,6 |

"Sem nenhuma foto" conta só se a busca trouxe algo, e não se a foto serve: isso é o que o dono (e depois os juízes) julga na página.

## O que não rodou

- **Juízes pagos:** declarados em `juizes.py` e desligados. Só rodam com `--juizes-pagos`, a chave no ambiente e `TETO_USD` (#1042). Faltam o id do modelo e o preço de cada um, a ler na página do fornecedor. **O caminho pago nunca foi executado.**
- **O conceito de 6 Termos** (hindsight, complacency, чинить, совесть, надежда, справедливость): a dica escrita à mão não bateu com nenhuma descrição do Wikidata e o Termo ficou sem conceito. Isso pesa contra o Commons e a imagem principal; 30 das 60 Frases tiveram conceito.
- **O texto do Cartão:** a consulta de cena, o rótulo em inglês e a dica do conceito são respostas fixas, escritas à mão em `conceitos.json`, no lugar do que o modelo de texto devolveria.

## Rodar de novo

```
python3 prototipos/benchmark-da-foto/rodar.py     # grava resultados.json (respostas das APIs ficam em cache/, fora do git)
python3 prototipos/benchmark-da-foto/pagina.py    # grava pagina.html
```

Só a biblioteca padrão do Python. O Openverse sem cadastro aceita 1.000 pedidos por dia e cada um levou cerca de 10 s.

## Arquivos

- `frases.json`: o conjunto de teste, copiado como está de `research/custo-medido` (#1036). 60 Frases inventadas, em inglês e russo.
- `conceitos.json`: as respostas fixas.
- `rodar.py` (a rodada), `fontes.py` (as quatro buscas), `rede.py` (pedidos com cache e espaçamento), `juizes.py` (os juízes, pagos desligados), `pagina.py` (monta a página).
- `resultados.json`, `pagina.html`: gerados.
