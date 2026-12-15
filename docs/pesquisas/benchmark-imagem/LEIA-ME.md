# Benchmark da imagem gerada: a imagem de hoje contra as baratas, em pares cegos (#1044)

Protótipo descartável do mapa #1035, na branch `prototype/benchmark-imagem-gerada`. Nunca vai para a main.

Segue as decisões do dono: a régua de #1041, o conjunto de teste de #1036 e as contas e o teto de #1042.

**Nada foi gasto.** Nenhuma API paga foi chamada, porque o arquivo de chaves de #1042 ainda não existe. Os adaptadores estão escritos pela documentação e só rodaram contra um simulador local. O `dados.js` desta branch é **simulado**: imagens desenhadas, vereditos sorteados, custo de tabela. Ele mostra como a página funciona e não diz nada sobre modelo nenhum.

## Como abrir

Abra `pagina.html` no navegador, direto do disco, sem servidor. Ela mostra 12 pares, um por vez: o Termo, a Frase e duas imagens. Uma é a de hoje e a outra é a do candidato; o lado e a ordem são sorteados.

- Vote com os botões ou com as setas: ← esquerda melhor, ↓ iguais, → direita melhor.
- Marque "erro grave" embaixo da imagem que ensinaria errado, antes de votar.
- Os votos ficam no navegador; dá para parar e voltar. No fim sai o resultado, e um botão baixa os votos em `.json`.

## Os três jeitos de rodar

| Comando | O que faz | Gasta? |
|---|---|---|
| `python3 gerar.py` | Monta a página com o que a rodada de verdade já gravou em `saida/`. Antes da primeira rodada, a página abre só com a tabela de preços. | Não. Não toca a rede. |
| `python3 gerar.py --simular` | Roda tudo contra o simulador em `127.0.0.1` e refaz o `dados.js` simulado desta branch. Leva cerca de meio minuto. | Não. |
| `python3 gerar.py --gastar --teto 15` | A rodada de verdade: gera as imagens, chama o juiz forte, monta os pares. | Sim, até o teto dado. |

## A rodada de verdade, quando as chaves existirem

1. O dono põe `OPENROUTER_API_KEY=`, `FAL_KEY=` e `TETO_USD=30` em `~/.config/benchmarks-pm.env` (#1042). O protótipo lê o arquivo e nunca imprime nem grava uma chave.
2. Teste barato antes: `python3 gerar.py --gastar --teto 1 --limite 2`. São 2 Cartões em cada modelo mais o juiz, cerca de US$ 0,73 no pior caso. É a primeira vez que os adaptadores encontram as APIs reais; leia as falhas no resumo.
3. A rodada inteira: `python3 gerar.py --gastar --teto 15`.

Pelo preço de tabela, a rodada inteira sai por cerca de US$ 10,90 (R$ 62): US$ 5,60 de imagens e US$ 5,28 do juiz forte. No pior caso conhecido sobe para US$ 12,50 (R$ 72): o motor de hoje não manda `quality`, e se a OpenAI escolher `high` a imagem de hoje custa US$ 0,053 em vez de US$ 0,013.

Uma chamada paga só sai se tudo isto valer junto:

- veio `--gastar` com `--teto`, e o `--teto` não passa do `TETO_USD` do arquivo;
- o modelo (ou o juiz) está com `ligado: true` em `modelos.json`;
- a conta dele tem chave;
- o previsto da rodada cabe no teto, e depois cada chamada ainda cabe no que sobrou.

O gasto conta o custo real de cada chamada (`usage.cost` no OpenRouter; unidades cobradas vezes o preço da unidade na fal). A rodada grava depois de cada chamada e continua de onde parou sem pagar de novo. Chave recusada ou crédito no fim (401, 402, 403) param a conta inteira. Todo pedido ao OpenRouter sai com `data_collection: deny`.

## O que roda

- **40 Cartões:** as classes `abstrato` e `expressao` do conjunto de teste (24 em inglês, 16 em russo), que é onde a foto menos serve. `--classes` muda isso.
- **O prompt** é um molde fixo com o Termo e a Frase, igual para todos os modelos. No motor ele vem de uma chamada de texto paga; um prompt gravado do motor entra em `prompts.json` (`{"en-11": "..."}`) e passa na frente do molde.
- **Linha de base:** a imagem de hoje, `gpt-image-2.5-flare` sem `quality`, pelo OpenRouter.
- **11 candidatos**, todos em 1024x1024:

| Conta | Candidatos |
|---|---|
| fal | Z-Image-Turbo, FLUX.1 schnell, Ideogram 4.6 very low |
| OpenRouter | GPT-Image-2.5 Flare `low`, FLUX.2 klein 4B, FLUX 3 Klein, Recraft V4.1 Flash V2, e os 4 extras que o dono pediu em #1042: MiniMax H3 Image, Qwen-Image 2.1 Turbo, Seedream 5.0 Flash, Hy-Image 3.5 |

Os endpoints, os parâmetros e os preços de tabela estão em `modelos.json`, lidos em 2026-12-10. Dois preços são chute até a medição, porque o OpenRouter cobra esses modelos por token: MiniMax H3 e Hy-Image 3.5.

## A régua (#1041) como está aqui

1. **O juiz forte** compara a imagem de cada candidato com a de hoje nos 40 Cartões: 440 pares. Ele vê A e B sem saber qual é a de hoje e responde qual é melhor, ou iguais, e se alguma tem erro grave.
2. **Cada Idioma passa sozinho.** Em cada Idioma, o juiz corta o candidato que empata ou ganha em menos de 80% dos Cartões. O mais barato que sobra é o finalista daquele Idioma.
3. **O dono julga 12 pares:** 5 por Idioma, o finalista contra a de hoje, mais 2 de controle, em que os dois lados são a imagem de hoje gerada duas vezes.
4. **Passou** o finalista que empata ou ganha em pelo menos 80% dos pares do dono (4 de 5) sem nenhum erro grave. Vale o voto do dono, não o do juiz.
5. **Se o finalista não passa,** a página diz quem é o próximo mais barato que passou no juiz. Ponha o id do reprovado em `regua.reprovados_pelo_dono` do `modelos.json` e rode `python3 gerar.py`: os 5 pares do Idioma passam a ser do próximo, sem gastar nada. Se ninguém mais passou, continua a imagem de hoje.

Três pontos em que o ticket não fecha o número e o protótipo escolheu (todos em `modelos.json`):

- **O juiz é `x-ai/grok-4.7`,** pelo OpenRouter, o mesmo nos três benchmarks. Nenhum candidato é da xAI, como a régua pede. É provisório: o dono pode trocar, mudando `juiz.modelo_na_api`, `juiz.max_tokens` e `juiz.usd_por_par`. A alternativa é o melhor Mistral com visão, `mistralai/mistral-large-4-0`, que sairia por cerca de US$ 1,85 nos 440 pares em vez de US$ 5,28.
- **2 pares de controle** dos 10 da régua ficam com a imagem.
- **O corte do juiz é o mesmo 80% do dono.** A régua diz só "corta o que perde".

## O que nunca foi testado

- **Nenhum adaptador encontrou a API real.** O formato do pedido e da resposta vem da documentação do OpenRouter (Image API, `POST /api/v1/images`) e da fal (`POST https://fal.run/<endpoint>`). O simulador foi escrito pela mesma leitura, então ele não pega um erro de leitura.
- **O custo medido da fal** depende do cabeçalho `X-Fal-Billable-Units`. Se ele não vier, a linha grava o preço de tabela e a página diz "de tabela".
- **O raciocínio do juiz.** O Grok 4.7 raciocina antes de responder, e o raciocínio conta no limite de saída (`juiz.max_tokens`, 1.000). Se o limite acabar antes da resposta, o par é cobrado e fica sem veredito, com a falha "o juiz não respondeu em JSON". O teste de 2 Cartões mostra isso em 22 pares; o conserto é subir `juiz.max_tokens` e `juiz.usd_por_par`.
- **O tamanho das imagens para o juiz.** Cada par vai com as duas imagens inteiras, em base64. Uma PNG muito grande pode passar do limite do juiz; a falha fica escrita e o par fica sem veredito.

## Os arquivos

| Arquivo | Papel |
|---|---|
| `gerar.py` | A rodada: gera, chama o juiz, aplica a régua, respeita o teto. |
| `modelos.json` | As contas, a régua, o juiz e os modelos, com o preço de tabela. |
| `contas.py` | As chaves, o pedido HTTP com as repetições, o caixa do teto. |
| `adaptadores.py` | Um adaptador para o OpenRouter e um para a fal. |
| `juiz.py` | O pedido ao juiz forte e a leitura da resposta. |
| `regua.py` | As contas da régua: placar, corte, finalistas, pares cegos. |
| `relato.py` | Escreve o `dados.js` e o resumo no terminal. |
| `simulador.py` | O OpenRouter e a fal de mentira do `--simular`. |
| `pagina.html`, `pagina.css`, `pagina.js` | A página dos pares cegos e do resultado. |
| `dados.js` | Gerado. O que está nesta branch é o simulado. |
| `../conjunto-de-teste/frases.json` | O conjunto de teste da #1036, sem mudança. |

`saida/` (a rodada de verdade) e `simulado/` ficam fora do git. Depois da rodada de verdade, a página precisa das 24 imagens dos pares, que estão em `saida/`.
