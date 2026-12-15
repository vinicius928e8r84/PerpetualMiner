# Benchmark da imagem gerada: a imagem de hoje contra todas as outras, em pares cegos (#1044)

Protótipo descartável do mapa #1035, na branch `prototype/benchmark-imagem-gerada`. Nunca vai para a main.

Segue a régua de #1041, o conjunto de teste congelado v2 (branch `research/custo-medido`, #1036) e as contas de #1042.

**Rodou de verdade em 15/12/2026**, com as chaves reais: 67 linhas de catálogo (modelo e ajuste) do OpenRouter e da fal, que cobrem todos os modelos de imagem de uso geral das duas listas ao vivo, do mais caro ao mais barato, e o juiz forte Claude Opus 5.5. 62 geraram imagem; 5 endpoints da fal tinham saído do ar. O custo de cada linha é o que o provedor cobrou. Os números estão no comentário de #1044 e na tabela da página.

## Como abrir

Abra `pagina.html` no navegador, direto do disco, sem servidor. Ela mostra os pares para o seu voto, um por vez: o Termo, a Frase e duas imagens. Uma é a de hoje e a outra é a do finalista (ou a de hoje gerada de novo, nos pares de controle). O lado e a ordem são sorteados, e o nome do arquivo da imagem não diz o modelo.

- Vote com os botões ou com as setas: ← esquerda melhor, ↓ iguais, → direita melhor.
- Marque "erro grave" embaixo da imagem que ensinaria errado (outro sentido do Termo, texto na imagem, parte absurda), antes de votar.
- Os votos ficam no navegador; dá para parar e voltar. No fim sai o resultado, com a tabela de todos os modelos, e um botão baixa os votos em `.json`.

As imagens da página são cópias de ~400 px em WebP (`imagens/`). As originais ficam só no disco de quem rodou, em `saida/`, fora do git.

## Os três jeitos de rodar

Rode da pasta do benchmark, com `python3 -I`. Imagens de verdade pedem o Pillow (`uv run --with pillow python3 -I gerar.py`).

| Comando | O que faz | Gasta? |
|---|---|---|
| `python3 -I gerar.py` | Monta a página com o que já está em `saida/`. | Não. Não toca a rede. |
| `python3 -I gerar.py --simular` | Roda tudo contra o simulador em `127.0.0.1` e escreve em `simulado/`. | Não. |
| `python3 -I gerar.py --gastar --fase triagem --teto openrouter=9 --teto fal=5` | Chama as APIs de verdade. | Sim, até o teto de cada conta. |

Uma chamada paga só sai se tudo isto valer junto: veio `--gastar` com um `--teto` para a conta (a soma não passa do `TETO_USD` de `~/.config/benchmarks-pm.env`); o modelo está com `ligado: true`; a conta tem chave; e a reserva da chamada cabe no que sobrou do teto. A reserva é o maior entre o pior caso de tabela e o maior custo já medido daquele modelo. O juiz tem um teto próprio, `juiz.teto_usd` (US$ 4).

Todo pedido ao OpenRouter sai com `data_collection: deny`. Chave recusada ou crédito no fim (401, 402, 403) param a conta inteira; duas falhas seguidas param o modelo.

## O que roda

- **Duas fases.** A triagem põe todos os modelos em 4 Cartões (2 por Idioma, `cartoes.triagem`). Os finalistas (`--fase finalistas --modelos ...`) vão a mais 14 Cartões (`cartoes.finalistas`), para chegar a 9 por Idioma. Os 18 Cartões são das classes `abstrato` e `expressao`, as difíceis para imagem.
- **O prompt** de cada Cartão é o que o motor de hoje escreveria (`prompts.json`, feito por `prompts_do_motor.py` com o gpt-4o e o prompt de fábrica do Nível iniciante). Em russo é uma cena; em inglês o motor responde `Image: None` e o prompt vira a primeira busca, uma palavra só (`awkward`, `fairness`). Um modelo com `"prompt": "molde"` usa o Termo e a Frase no lugar.
- **Linha de base:** a imagem de hoje, `gpt-image-2.5-flare` sem `quality`, pelo OpenRouter. Sem `quality`, a OpenAI escolhe sozinha, e a imagem sai a US$ 0,053 ou US$ 0,094.
- **Controle e calibração:** a imagem de hoje é gerada uma segunda vez nos 18 Cartões (`cartoes.calibracao`), e o juiz compara as duas como compara qualquer candidato.

## A régua (#1041) como está aqui

1. **O juiz forte** (`anthropic/claude-opus-5.5`, as duas imagens a 768 px) compara cada candidato com a imagem de hoje, sem saber qual é qual, e diz qual é melhor, ou iguais, e se alguma tem erro grave.
2. **Cada Idioma passa sozinho.** O juiz corta o candidato que empata ou ganha em menos do corte do Idioma. Com `regua.corte_calibrado`, o corte é o menor entre 80% e o que a própria imagem de hoje tirou contra ela mesma no Idioma. A #1041 diz só que o juiz "corta o que perde"; com 80% fixo, o juiz cortaria a própria imagem de hoje em inglês (56%).
3. **O finalista** de um Idioma é o mais barato que passou no juiz e foi julgado em pelo menos `regua.minimo_de_julgados` (8) Cartões do Idioma. Passar 2 de 2 na triagem não basta.
4. **O dono julga** até 5 pares por Idioma, o finalista contra a de hoje, mais 2 de controle.
5. **Passou** o finalista que empata ou ganha em pelo menos 80% dos pares do dono, sem nenhum erro grave. Vale o voto do dono, não o do juiz.
6. **Se o finalista não passa,** ponha o id dele em `regua.reprovados_pelo_dono` de `ajustes.json` e rode `python3 -I gerar.py`: a vez passa ao seguinte da fila, sem gastar nada. Se ninguém mais passou no juiz, continua a imagem de hoje.

## O que a rodada mostrou sobre o próprio benchmark

- **O juiz varia muito com 9 Cartões.** A imagem de hoje contra ela mesma empatou ou ganhou em 5 de 9 em inglês e 8 de 9 em russo. Um Cartão a mais ou a menos muda o placar em 11 pontos.
- **O erro grave depende do Cartão, não do modelo.** O juiz marcou erro grave na imagem de hoje em 6 dos 9 Cartões em inglês e 3 dos 9 em russo, sempre nos mesmos Cartões, quase sempre por texto escrito na imagem.
- **O lote do OpenRouter não serve ao juiz:** ele recusa imagem em data URL. O raciocínio do Opus 5.5 é obrigatório e conta como saída: por isso `juiz.max_tokens` é 1500.
- **Cinco endpoints da fal saíram do ar** (HTTP 410): ERNIE Image, ERNIE Image Turbo, HiDream O1, HiDream O1 Dev e MOSS Image. Estão com `ligado: false`.
- **Uma chamada que cai por tempo pode ser cobrada.** A fal cobrou duas imagens do Wan 2.7 que não chegaram; o livro de chamadas tem as duas.

## Os arquivos

| Arquivo | Papel |
|---|---|
| `gerar.py` | A rodada: monta o plano, gera, chama o juiz, aplica a régua, escreve a página. |
| `ajustes.json` | À mão: as contas, a régua, o juiz forte e os Cartões de cada fase. |
| `modelos-openrouter.json`, `modelos-fal.json` | Gerados por `catalogo.py` (não edite): os modelos, com endpoint, parâmetros e preço de tabela lido em 15/12. |
| `catalogo.py` | A lista dos modelos; `python3 -I catalogo.py` refaz os dois arquivos acima. |
| `tabela.py` | Junta os três arquivos numa tabela só. |
| `rodada.py` | O plano, a rodada, a retomada e o livro de chamadas (`saida/chamadas.jsonl`). |
| `teto.py` | As reservas, o previsto e a conferência do teto antes de gastar. |
| `chamadas.py` | As chamadas pagas: imagens em paralelo e o juiz no ritmo do OpenRouter. |
| `contas.py` | As chaves, o pedido HTTP com repetições, o caixa do teto. |
| `adaptadores.py` | Um adaptador para o OpenRouter e um para a fal. |
| `juiz.py` | O pedido ao juiz forte e a leitura da resposta. |
| `regua.py` | As contas da régua: placar, corte, finalistas, pares cegos. |
| `reduzir.py` | As cópias de 768 px para o juiz e de ~400 px para a página. |
| `relato.py` | Escreve o `dados.js` e o resumo no terminal. |
| `prompts_do_motor.py`, `prompts.json` | O prompt de imagem que o motor de hoje escreve para cada Cartão. |
| `simulador.py` | O OpenRouter e a fal de mentira do `--simular`. |
| `pagina.html`, `pagina.css`, `pagina.js` | A página dos pares cegos e do resultado. |
| `dados.js`, `imagens/` | Gerados por `gerar.py` a partir de `saida/`. |

`saida/` (a rodada de verdade, com as imagens originais, os vereditos e o livro de chamadas) e `simulado/` ficam fora do git.
