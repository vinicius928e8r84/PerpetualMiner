# Protótipo #1045: benchmark do texto do Cartão

**Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono.**

Protótipo descartável do mapa #1035. Fica só nesta branch `prototype/benchmark-texto`, nunca na main.

**Nenhuma API paga foi chamada e nenhuma conta foi criada.** Os Cartões que a página mostra são respostas fixas, escritas à mão (`respostas_fixas.json`); as Frases são inventadas (`frases.json`).

## Abrir

Abra `pagina.html` no navegador (ela lê `dados.js`, que já está na branch).

## Rodar de novo

```
uv venv /tmp/bench && uv pip install --python /tmp/bench/bin/python tiktoken
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py
```

Sem o `tiktoken` o script roda, mas estima os tokens por caracteres e avisa.

## O que cada arquivo é

| Arquivo | O que é |
|---|---|
| `benchmark.py` | O harness. Monta o pedido e valida a resposta pelas funções do próprio motor (`engine/parser.py`, `engine/generate_cards.py`), conta tokens, estima custo, escreve `dados.js`. |
| `instrucoes/en_iniciante_enxuta.txt` | A instrução enxuta (inglês, iniciante): 1.033 tokens contra 2.050 da de hoje. |
| `modelos.json` | A lista curta da #1040 com os preços da pesquisa, o endereço e o nome da variável da chave de cada um. |
| `frases.json` | 8 Frases de teste inventadas. Provisório: o conjunto fixo é o da #1036. |
| `respostas_fixas.json` | 5 respostas escritas à mão (uma errada de propósito, para mostrar a recusa do motor). |
| `pagina.html` + `dados.js` | A página lado a lado, sem rótulo, com o botão de revelar. |

## O que foi suposto

- **#1041 (régua):** o dono julga num teste cego, lado a lado, sem saber qual é qual. A página esconde a origem até o botão "Revelar qual é qual" e guarda os reprovados no navegador.
- **#1036 (conjunto de teste):** Frases inventadas, nunca as do dono. As 8 daqui são provisórias e só em inglês.
- As páginas dos dois grillings não estavam anexadas aos tickets quando isto foi escrito; se a recomendação ★ for outra, a página muda.

## Ligar os modelos (só depois da #1042)

Os adaptadores estão prontos e desligados. Para ligar, com o teto aprovado:

1. Em `benchmark.py`, `ADAPTADORES_LIGADOS = True`.
2. Ponha no ambiente as chaves dos modelos que quiser (os nomes estão em `modelos.json`, campo `chave`). Modelo sem chave fica de fora.
3. `benchmark.py --ligar --teto-usd 1`. O script para quando o gasto somado chega ao teto.

Antes de ligar, confira `url` e `modelo_na_api` de cada modelo na página do fornecedor: vieram dos nomes da pesquisa e **nenhum foi testado**.

## O que falta

- Chamar os modelos (espera a #1042) e ver o texto de verdade: toda a conta de custo aqui é de tabela de preço.
- Russo: não há instrução enxuta nem Frases russas.
- A instrução enxuta passa do mínimo do cache (1.024) por só 9 tokens, contados com o tokenizador da OpenAI; outro fornecedor pode contar menos.
- Só o Nível iniciante.
