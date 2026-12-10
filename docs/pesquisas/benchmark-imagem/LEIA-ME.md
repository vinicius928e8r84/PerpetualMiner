# Benchmark da imagem gerada: o mesmo Cartão em cada modelo, lado a lado (#1044)

**Supõe as recomendações ★ de #1041 e #1036, ainda sem resposta do dono.**

Protótipo descartável do mapa #1035, na branch `prototype/benchmark-imagem-gerada`. Nunca vai para a main. **Nada foi gasto:** nenhuma API paga foi chamada, nenhuma conta criada, nenhum dado do dono.

## Como abrir

Abra `pagina.html` no navegador (direto do disco, sem servidor). Hoje ela mostra o espaço de cada imagem vazio, porque os adaptadores estão desligados até as chaves de #1042.

Para ver a página cheia, sem gastar nada: `python3 gerar.py --simular` e recarregue. As imagens são desenhos locais, e a página avisa que são simuladas. `python3 gerar.py` volta ao estado vazio.

## O que tem aqui

| Arquivo | Papel |
|---|---|
| `gerar.py` | Para cada Cartão e cada modelo: gera a imagem com o mesmo prompt, mede o tempo, anota o custo, grava em `saida/` e monta o `dados.js`. Sem `--gastar`, não toca a rede. |
| `modelos.json` | O modelo de hoje (linha de base) e a lista curta de 7 da #1039, com o preço de tabela e `ligado: false` em todos. |
| `pagina.html`, `pagina.css`, `pagina.js` | A página do julgamento: um Cartão por vez, as imagens sem rótulo e em ordem embaralhada, um clique em cada uma que serve. No fim, a tabela revela modelo, quantas serviram, custo em dólar e em real, e tempo. |
| `dados.js` | Gerado pelo `gerar.py`: os Cartões, os modelos e os resultados que a página lê. |
| `../conjunto-de-teste/frases.json` | O conjunto de teste da #1036, copiado da branch `research/custo-medido` sem mudança. |

## O que foi suposto (troca quando o dono responder)

- **#1041, a régua:** o dono julga às cegas, lado a lado, com uma pergunta só por imagem: "serve para este Cartão?". Mais de uma pode servir. Um modelo barato passa se servir em tantos Cartões quanto a linha de base (a tabela do fim ordena por isso). Sem nota de modelo forte por enquanto.
- **#1036, o conjunto:** as 60 Frases inventadas de `frases.json`. "Cartões em que nenhuma foto serve" ainda não foi medido, então entram as classes `abstrato` e `expressao` (40 Cartões). Com a lista medida em mãos: `--classes` ou um filtro novo no `gerar.py`.
- **O prompt:** no motor ele vem do texto do Cartão, que é pago. Aqui é um molde fixo com o Termo e a Frase, igual para todos os modelos. Um prompt gravado do motor entra em `prompts.json` (`{"en-11": "..."}`) e passa na frente do molde.

## Para ligar, depois de #1042

1. Em `modelos.json`, `ligado: true` no modelo e a chave dele na variável de ambiente de `chave_env` (fora do repo).
2. `python3 gerar.py --gastar --teto <US$ aprovado>`. O roteiro soma o preço de tabela antes e não chama nada se passar do teto.

## O que falta

- **Os adaptadores de fora da OpenAI** (Runware ou Cloudflare, SiliconFlow, BFL, Recraft, Ideogram) não estão escritos: são o `a_escrever` do `gerar.py`. Cada um pede a doc lida e uma chamada de teste, o que só dá com a chave.
- **O adaptador da OpenAI** (`formato_openai`, o modelo de hoje e o `quality: low`) está escrito, mas nunca rodou.
- **O custo medido:** hoje a linha grava o preço de tabela e guarda o `usage` que a API devolver. Converter `usage` em dólar fica para quando houver uma resposta real para ler.
- 40 Cartões nos 8 modelos, pelo preço de tabela: cerca de US$ 1,88 (R$ 10,75).
