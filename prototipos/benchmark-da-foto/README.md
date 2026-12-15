# Protótipo: benchmark da foto (#1043)

Protótipo descartável do mapa #1035. Fica só na branch `prototype/benchmark-da-foto`; não entra na main e não tem PR.

Segue a régua da #1041 e o conjunto de teste congelado v2 (branch `research/custo-medido`, #1036).

**A rodada paga rodou de verdade (2026-12-15), pelo OpenRouter, com o custo devolvido em cada resposta (`usage.cost`).** Gasto do benchmark, ensaios incluídos: US$ 3,65 (R$ 20,85), abaixo do ponto de parada de US$ 4. Nada no fal nem na OpenAI.

## Abrir

Abra `pagina.html` no navegador, com internet: as fotos carregam direto do Openverse e do Wikimedia Commons (nenhuma foto fica no repo).

A página mostra um par de fotos por vez para o mesmo Cartão: a que o pipeline de hoje escolheu e a de uma das duas finalistas, em lados sorteados, sem rótulo. Cada par tem três botões ("a esquerda é melhor", "iguais", "a direita é melhor") e uma caixa de "erro grave" em cada foto. São 20 pares, 5 por finalista e Idioma, mais 4 de controle (a mesma foto dos dois lados). Os votos ficam no navegador; dá para parar e voltar.

"Ver o resultado" mostra quem passou pela régua no seu voto, o que o juiz forte achou, o custo por 1.000 Cartões em dólar e em real (US$ 1 = R$ 5,71), os créditos das fotos e um texto para colar no ticket.

`resumo.md` tem a tabela das 55 combinações. `buscas.html` é a página anterior: o que cada busca grátis traz, antes de qualquer juiz.

## O que rodou

- **Cartões:** os 50 com `medir: true` do conjunto congelado v2 (30 en, 20 ru; 17 concretos, 17 abstratos, 16 expressões). Os 10 de reserva ficam de fora. Todas as combinações viram os mesmos 50.
- **Juízes** (`candidatos.json`): o de hoje (`openai/gpt-4.1-mini` com a foto cheia, como `engine/image_judge.py`), o mesmo com a miniatura de 600 px, e nove modelos menores com a miniatura (dez juízes, porque o `gpt-6-luna` entra duas vezes): `gpt-6-luna` (sem raciocínio; com a imagem em `detail: low` e em `auto`), `gemini-2.5-flash-lite`, `claude-haiku-5.5`, `seed-2.0-mini`, `qwen3.8-flash`, `qwen4-35b-a3b`, `glm-5.3-flash`, `gemma-4-26b`, `gpt-4.1-nano`. Mais uma linha de base de custo zero, "sem juiz": a primeira foto da busca.
- **Formato da resposta** (`pago.py`), a mesma instrução do motor nos três:
  - `texto`: o de hoje, JSON livre com nota e motivo de cada foto (`json_object`);
  - `schema_min`: saída estruturada estrita, só a escolha numa lista fechada de índices ou "nenhuma";
  - `schema_graus`: saída estruturada, um grau fechado por foto (ótima, boa, fraca, inútil) e a escolha.
- **Buscas:** Openverse como hoje (até 24, 8 ou 4 fotos), Openverse filtrado pelas etiquetas, Commons (P180) e Wikidata (P18), e quatro cascatas (por exemplo "Wikidata, senão Commons, senão Openverse"), montadas na análise a partir das rodadas de cada busca, com o custo somado.
- **Repetições:** a mesma pergunta com as fotos em outra ordem (semente fixa) no juiz de hoje, nas sete combinações baratas que pareciam boas na primeira rodada e na cascata mais barata que passou nela. 2.389 julgamentos pagos nos 50 Cartões.
- **Juiz forte** (`forte.py`, `x-ai/grok-4.7`, outra família): um pedido por Cartão, às cegas, com todas as fotos que alguma combinação escolheu (a de hoje sempre junto); devolve nota de 0 a 100 e erro grave por foto. 87 pedidos, 411 notas. Mais 10 Cartões julgados de novo, em outra ordem (80 notas), para medir o quanto o próprio forte varia.

## Como a régua (#1041) foi aplicada

- **Empata ou ganha da de hoje:** pelas notas do forte no mesmo pedido; diferença de até 5 pontos é empate. A mesma foto é empate. Se a barata fica sem foto e a de hoje é usável (nota 55 ou mais, sem erro grave), a barata perde.
- **Corte:** em cada Idioma, empata ou ganha em pelo menos 80% dos Cartões e não tem mais erros graves que a de hoje. Com repetições, vale a soma delas.
- **Finalistas:** as duas mais baratas que a de hoje que passaram no corte, uma por modelo, preferindo as que passaram nos dois Idiomas e também na repetição. Hoje: `qwen3.8-flash` e `glm-5.3-flash`, as duas com `schema_min` no Openverse de hoje com até 24 fotos.
- **Custo "com a geração":** o custo do juiz mais US$ 0,01317 por Cartão sem foto, que iria para a imagem gerada de hoje.

## Rodar de novo

Precisa de `~/.config/benchmarks-pm.env` com `OPENROUTER_API_KEY=`. As respostas ficam em `cache/` (chave: nome e hash do pedido inteiro) e não são pagas duas vezes; cada roteiro para sozinho no `--teto`.

```
python3 baixar.py                                   # as fotos das buscas grátis, em cache/
python3 pago.py --juizes qwen3.8-flash --formatos schema_min --fotos 24 --gastar   # sem --gastar só conta
python3 forte.py --gastar                           # nota do forte para as fotos novas
python3 analise.py                                  # julgamentos.json e resumo.md
python3 pagina.py                                   # pagina.html
```

## Limites

- O juiz forte é um modelo só. Julgando de novo os mesmos 10 Cartões, a diferença de nota por foto teve mediana 4 e média 8 pontos; o lado do corte (perde ou não perde da de hoje) saiu igual em 325 de 351 pares (93%). Taxas perto de 80% estão dentro desse ruído.
- 30 Cartões en e 20 ru: um Cartão é 3 pontos percentuais em en e 5 em ru.
- O juiz que compara a foto real com a imagem gerada (o segundo pedido do motor, quando nenhuma foto serve) não foi medido.
- Os arquivos antigos da fase simulada (`julgar.py`, `juizes.py`, `juizes.json`, `simulado.py`) ficaram, mas a página não usa mais.

## Arquivos

- `frases.json`: o conjunto congelado v2. `conceitos.json`: as respostas fixas das buscas.
- `rodar.py`, `fontes.py`, `rede.py`, `baixar.py`: as buscas grátis e as fotos. `resultados.json`, `buscas.html`.
- `nucleo.py` (pedido ao OpenRouter, cache, livro de gastos com teto), `pago.py` (os juízes), `forte.py` (o juiz forte), `candidatos.json`.
- `execucoes.jsonl` (cada julgamento: escolha, tokens, US$, segundos), `forte.jsonl` (as notas do forte), `gastos.jsonl` (cada chamada paga).
- `analise.py` → `julgamentos.json`, `resumo.md`. `regua.py` (finalistas e pares do dono), `pagina.py`, `pagina.modelo.html`, `pagina.css`, `pagina.js` → `pagina.html`.

Só a biblioteca padrão do Python.
