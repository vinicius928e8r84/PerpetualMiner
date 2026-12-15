# Protótipo #1045: benchmark do texto do Cartão

Protótipo descartável do mapa #1035. Fica só na branch `prototype/benchmark-texto`, nunca na main.

**O `dados.js` desta branch é de verdade, sem juiz ainda (15/12):** os Cartões das 60 Frases do conjunto congelado v2 nas 18 combinações (9 modelos × instrução de hoje e enxuta), mais a segunda tirada do gpt-4o de hoje nas 20 Frases da fase 1, que o controle usa. Custaram US$ 0,79 no OpenRouter (soma do `usage.cost` de cada pedido). O juiz forte espera o dono aprovar o teto (D90). A aba "Custo e validação" já mostra o custo medido por Cartão; a aba "Todos os Cartões" mostra os Cartões lado a lado e sem rótulo.

## Abrir

Abra `pagina.html` no navegador (ela lê `dados.js`, que já está na branch). Três abas:

- **Julgar às cegas**: os pares da régua (#1041). Um lado é o Cartão de hoje, o outro é o do finalista mais barato; a ordem é sorteada e não há rótulo. Três botões (esquerdo melhor, iguais, direito melhor) e a caixa de erro grave em cada lado. São 10 pares por Idioma mais os pares de controle (o de hoje contra ele mesmo), misturados. Os votos ficam no navegador; no fim a página diz se o finalista passou em cada Idioma, mostra onde o dono e o juiz forte discordaram e baixa os votos em JSON. Se o finalista não passa, um botão traz os pares do seguinte.
- **Custo e validação**: por Idioma, cada modelo com a instrução de hoje e com a enxuta: conta de tabela sem e com cache, custo medido, quantas vezes a validação do motor recusou, Frases sem Cartão, placar do juiz forte.
- **Todos os Cartões**: cada Frase com o Cartão de todos os modelos, lado a lado e sem rótulo, com o botão de revelar.

## Rodar de novo (simulado, US$ 0)

```
uv venv /tmp/bench && uv pip install --python /tmp/bench/bin/python tiktoken
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py
```

Sem o `tiktoken` o roteiro roda, mas estima os tokens por caracteres e avisa.

## Ligar os modelos (o que depende do dono)

Tudo vai pelo OpenRouter, com uma chave só (#1042). Quem põe a chave é o dono, direto no arquivo `~/.config/benchmarks-pm.env`:

```
OPENROUTER_API_KEY=...
TETO_USD=30
```

Depois, em dois passos:

```
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py --ligar --frases 2 --teto-usd 1
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py --ligar
```

O primeiro passo custa centavos e mostra se algum id ou parâmetro do catálogo está errado antes da rodada inteira. As respostas ficam guardadas em `cache/`, então o segundo passo não paga de novo o que o primeiro já pagou, e uma rodada interrompida continua de onde parou.

A rodada inteira está prevista em **US$ 6,30** (Cartões US$ 0,99, juiz forte US$ 5,31 em 1.020 pares), a preço de tabela e sem contar o cache.

O que protege o teto:

- Sem `--ligar`, nada é chamado. Com `--ligar` e sem chave ou sem `TETO_USD`, o roteiro sai com a mensagem do que falta.
- `--teto-usd` é o teto de uma execução (US$ 10 se não for dito). Ele nunca passa do que sobra de `TETO_USD` depois de descontar o que a chave já gastou no OpenRouter, porque o teto da #1042 é um só para os três benchmarks.
- A execução para em 90% do teto e grava a página com o que tem, marcada como interrompida.
- Chave, crédito ou orçamento recusado pelo OpenRouter para tudo. Um modelo que falha três vezes sai da rodada, e a página diz qual foi e por quê.
- Todo pedido vai com `data_collection: deny`. A chave não é escrita em arquivo nenhum.

## A rodada dos finalistas

A rodada final só olha os finalistas que o dono escolheu, mais o gpt-4o de hoje e o controle (o gpt-4o contra ele mesmo):

```
FIN='gpt-6-luna|enxuta,qwen3.7-flash|enxuta,qwen3.7-flash|hoje,qwen3.8-flash|enxuta,qwen3.8-flash|hoje'
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py --ligar --finalistas "$FIN" --dois-lados --amostra 20 --teto-usd 8 --paralelo 4
node prototipos/benchmark-texto/conferir-a-pagina.mjs
```

- `--finalistas` tira as outras combinações da rodada e da página, e põe todos os finalistas na fila de voto do dono: 10 pares de cada um em cada Idioma, mais 5 pares de controle por Idioma. Os pares do dono não dependem do juiz forte.
- `--amostra N` manda o juiz forte olhar só as primeiras N Frases de cada Idioma, uma classe por vez. Uma amostra maior continua a menor: `--amostra 20` não paga de novo o que `--amostra 3` já pagou.
- `--dois-lados` pergunta cada par duas vezes, com os lados trocados. Um erro grave só conta se o juiz o aponta no mesmo Cartão nas duas perguntas (de idioma ou de sentido, tanto faz); o que ele aponta numa pergunta só fica contado à parte, em `numa_ordem_so`. Um voto que só segue a posição vira empate.
- A régua (decidida em 15/12): passa quem empata ou ganha em pelo menos 80% dos pares e não tem mais erros graves que o Cartão de hoje nos mesmos pares (`passou`). A leitura pela letra antiga da #1041, "nenhum erro grave", fica ao lado para comparar (`passou_pela_letra`).
- `cartoes-da-rodada-anterior.json` guarda os Cartões que a rodada das 18 combinações já pagou para o gpt-4o, o gpt-6-luna e o qwen3.7-flash. Com `--ligar`, a rodada usa esses Cartões em vez de pedir outros.
- `conferir-a-pagina.mjs` abre a página no Chromium (Playwright de `e2e/`), vota em todos os pares, recarrega, baixa o arquivo e confere que nenhum voto se perdeu. Com um endereço como argumento, confere a página servida nele.

Os votos do dono ficam no navegador, numa chave fixa, e cada par tem um nome que só muda se um dos dois Cartões mudar. Gerar o `dados.js` de novo, com mais pares do juiz forte, não apaga voto nenhum.

## Os juízes de assinatura e a amostra do dono

O dono não julga os 110 pares. Quem julga são dois juízes IA pela assinatura dele, chamados pelo `pi`, sem crédito de API: Claude Fable 5.2 (raciocínio alto) e GPT 6.3 Astra (raciocínio médio). Eles recebem a mesma rubrica e a mesma mensagem do juiz forte, às cegas, cada par duas vezes com os lados trocados. A régua da #1041 vale sobre eles.

```
/tmp/bench/bin/python prototipos/benchmark-texto/juizes_ia.py
/tmp/bench/bin/python prototipos/benchmark-texto/benchmark.py --ligar --finalistas "$FIN" --dois-lados --amostra 20 --teto-usd 8 --paralelo 4
```

- `juizes_ia.py` lê os pares do `dados.js`, pergunta aos dois juízes e grava `juizes-ia.json`. As respostas ficam em `cache/juizes-ia.jsonl`: rodar de novo não pergunta de novo.
- O `benchmark.py`, rodado depois, junta ao `dados.js` o que os juízes disseram, a régua por Idioma, a concordância entre os juízes, o juiz forte e o dono, e a amostra do dono. Com a guarda cheia, essa segunda rodada não paga nada.
- A amostra do dono (`amostra.py`) tem 20 pares: todos os pares de finalista em que os dois juízes IA discordam no lado da régua (um diz que o finalista perdeu, o outro que não), um sorteio que completa por Idioma e finalista, e um par de controle por Idioma. Os pares que o dono já votou (`votos-do-dono.json`) contam na comparação e não voltam.
- A página mostra só a amostra. Depois do voto, mostra par a par o que cada juiz disse, quantas vezes cada juiz concordou com o dono, e a régua pelos juízes IA.

## Mais 40 Frases em russo, só para o gpt-6-luna

O `gpt-6-luna` com a instrução enxuta passou em inglês e, em russo, ficou abaixo dos 80% com 10 e 20 pares, como o próprio controle. Para decidir o russo com mais pares, `russo_a_mais.py` julga 40 Frases novas (`frases-do-russo-a-mais.json`, ru-25 a ru-64, inventadas, fora do conjunto fixo):

```
/tmp/bench/bin/python prototipos/benchmark-texto/russo_a_mais.py --ligar --juizes fable-5.2,gpt-6.3-astra
```

- Escreve três Cartões por Frase: o do `gpt-4o` de hoje, uma segunda resposta do `gpt-4o` (o controle) e o do `gpt-6-luna` enxuta. `--ligar` paga só o que não está na guarda; o teto é de US$ 0,50 (`--teto-usd`).
- Os juízes de assinatura julgam os 80 pares (40 do finalista, 40 de controle) às cegas e com os lados trocados, sem crédito de API. O juiz forte não entra.
- Grava `russo-a-mais.json` com os Cartões, os vereditos e o placar de cada juiz. `fica_com_o_finalista` responde à pergunta: o finalista não ficou abaixo do controle e não teve mais erros graves que o Cartão de hoje nos mesmos pares.
- Essas Frases não entram no `dados.js` nem na página de voto.

## O que cada arquivo é

| Arquivo | O que é |
|---|---|
| `benchmark.py` | A entrada: lê os argumentos, liga ou simula, grava `dados.js` e imprime o resumo. |
| `bancada.py` | Junta as Frases, as instruções e o motor. O pedido e a validação são as funções do próprio motor (`engine/parser.py`, `engine/generate_cards.py`), sem cópia. |
| `rodada.py` | Escreve os Cartões: cada Frase em cada modelo com cada instrução, com a repetição que o motor faz quando a validação recusa. Guarda o teto. |
| `juiz.py` | O juiz forte: compara cada Cartão com o de hoje, às cegas e em lado sorteado, e fecha o placar por Idioma. |
| `custo.py` | A conta de tabela, com e sem cache, e a previsão de gasto da rodada. |
| `rede.py` | A chamada ao OpenRouter, a leitura da chave e do teto, e a guarda das respostas. |
| `simulado.py` | Os moldes e os sorteios da rodada simulada. |
| `resumo.py` | Monta o que a página lê: tabela, finalistas e os pares do dono. |
| `modelos.json` | Os candidatos, o juiz forte, os preços do catálogo do OpenRouter e o câmbio. |
| `frases.json` | O conjunto fixo da #1036, cópia idêntica e congelada: 60 Frases inventadas, 36 em inglês e 24 em russo. |
| `instrucoes/` | As instruções enxutas (inglês e russo, iniciante) e a rubrica do juiz forte. |
| `pagina.html`, `pagina.css`, `pagina-*.js` | A página. |
| `dados.js` | Gerado pelo roteiro. Não edite. |
| `cartoes-da-rodada-anterior.json` | Os Cartões já pagos na rodada das 18 combinações, para a rodada dos finalistas não pagar de novo. Não edite. |
| `conferir-a-pagina.mjs` | Vota em todos os pares da página, recarrega, baixa e confere os votos. |
| `juizes_ia.py` | Os dois juízes de assinatura julgam os pares da página pelo `pi`. Grava `juizes-ia.json`. |
| `juizes-ia.json` | Gerado pelo `juizes_ia.py`: o que cada juiz de assinatura disse de cada par. Não edite. |
| `amostra.py` | A régua sobre os juízes IA, a concordância entre os juízes e a amostra de pares do dono. |
| `votos-do-dono.json` | Os votos que o dono já deu, copiados do arquivo que ele baixou. |
| `russo_a_mais.py` | Mais 40 Frases em russo para o `gpt-6-luna` enxuta e o controle, julgadas pelos juízes de assinatura. Grava `russo-a-mais.json`. |
| `frases-do-russo-a-mais.json` | As 40 Frases a mais em russo (ru-25 a ru-64), inventadas, fora do conjunto fixo. |
| `russo-a-mais.json` | Gerado pelo `russo_a_mais.py`. Não edite. |

## Escolhas que o dono pode trocar

- **Juiz forte: `x-ai/grok-4.7`.** Escolha provisória do chief, a mesma nos três benchmarks. A régua pede um modelo de outra família que os candidatos; a alternativa é o melhor Mistral (`mistralai/mistral-large-4-0`). Trocar é o campo `juiz_forte` de `modelos.json`.
- **Só o Nível iniciante: desvio da #1041.** A régua pede os três Níveis misturados, mas o conjunto fixo da #1036 não tem Nível por Frase e os outros perfis não têm instrução enxuta. Os três Níveis ficam para quando o conjunto ganhar Nível por Frase. É ponto aberto para a spec.
- **Raciocínio desligado nos candidatos.** É como o Cartão sairia na tela. No juiz forte ele não desliga e fica no mínimo.

## Um ajuste no harness, não no conjunto

Doze Termos em inglês do conjunto fixo vêm com "to" (`to give up`). Em nove deles o "to" não está na Frase, e a validação do motor recusaria qualquer Cartão certo. O harness manda esses Termos sem o "to" e guarda o que mandou em `termo_enviado`; o `frases.json` não foi tocado.

## O que ainda não se sabe

- Nenhum id de `modelos.json` foi chamado. Vieram do catálogo público do OpenRouter; o `z-ai/glm-4.7-flashx` da pesquisa não existe lá, entrou o `z-ai/glm-4.7-flash`.
- O cache do `qwen3.7-flash` no OpenRouter não foi conferido: a documentação pede a marca `cache_control` para o Qwen, mas não cita este modelo. A coluna "Lido do cache" da rodada de verdade responde.
- A instrução enxuta em russo tem 599 tokens e fica abaixo do mínimo do cache em todos os modelos, menos no Haiku 5.5.
- O Flex da BytePlus e o fora-do-pico da DeepSeek ficam de fora (#1042): é o mesmo modelo, muda só o preço.
