# Protótipo: benchmark da foto (#1043)

Protótipo descartável do mapa #1035. Fica só nesta branch `prototype/benchmark-da-foto`; não entra na main e não tem PR.

Segue a régua da #1041, o teto e as contas da #1042, a lista curta de juízes da #1038 e as 60 Frases de teste da #1036.

**Os juízes ainda não rodaram: não há chave.** A página está cheia com dados simulados e avisa disso numa faixa vermelha. Gasto até aqui: US$ 0.

## Abrir

Abra `pagina.html` no navegador, com internet: as fotos carregam direto do Openverse e do Wikimedia Commons.

A página mostra um par de fotos por vez para o mesmo Cartão: a que o pipeline de hoje escolheu e a de uma combinação mais barata, em lados sorteados. Em cada par há três botões ("a esquerda é melhor", "iguais", "a direita é melhor") e uma caixa de "erro grave" em cada foto. São 20 pares mais 4 de controle. Os votos ficam guardados no navegador, então dá para parar e voltar.

No fim, "Ver o resultado" mostra quem passou pela régua, quantos Cartões ficariam sem foto, o custo em dólar e em real (US$ 1 = R$ 5,71), e um texto pronto para colar no ticket.

`buscas.html` é a página anterior: o que cada busca grátis traz para cada Termo, antes de qualquer juiz.

## O que é de verdade e o que é simulado

| Parte | Estado |
|---|---|
| As quatro buscas grátis nas 60 Frases, e as fotos | De verdade. Rodado em 2026-12-10, gasto US$ 0. |
| Qual foto cada juiz escolheu, a nota e os Cartões sem foto | **Simulado**: sorteado, com semente fixa. |
| Os votos do juiz forte e quem ele corta | **Simulado**: sorteado. |
| O custo por Cartão | **Simulado**: conta pela tabela de preço do OpenRouter e pelos tokens por foto da pesquisa #1038. |
| O caminho pago (pedido ao OpenRouter, cache, teto) | Escrito e testado só contra um servidor de mentira, local. **Nunca rodou com chave de verdade.** |

## O que o benchmark compara

56 combinações de busca, juiz e quantas fotos o juiz vê:

- **Buscas:** as quatro da tabela mais abaixo.
- **Juízes** (`juizes.json`): o de hoje (`gpt-4.1-mini` com a foto cheia) e os seis da lista curta da #1038 com a miniatura: `gpt-6-luna`, `gemini-2.5-flash-lite`, `claude-haiku-5.5`, `seed-2.0-mini`, `qwen3.8-flash` e `glm-4.6v`. Do GLM o OpenRouter só tem a versão cheia (#1042).
- **Fotos por pedido:** até 24, 8 ou 4 no Openverse como hoje; até 8 ou 4 no filtro e no Commons; até 4 na imagem principal.

A linha de base é o Openverse como hoje, com o juiz de hoje e até 24 fotos. Todos os juízes recebem a mesma instrução do motor (`engine/image_judge.py`) e a mesma nota mínima (55, de `engine/config.json`): abaixo dela o Cartão fica sem foto e iria para a imagem gerada.

Depois o **juiz forte** compara, Cartão por Cartão, a foto de cada combinação com a de hoje, sem saber qual é qual. Passa no corte quem empata ou ganha em pelo menos 80% dos Cartões comparados. As duas mais baratas que passam são as finalistas que vão para a página.

## Rodar de verdade

Precisa do arquivo `~/.config/benchmarks-pm.env` com `OPENROUTER_API_KEY=` e `TETO_USD=` (#1042). Sem ele o roteiro para antes de qualquer pedido.

```
python3 prototipos/benchmark-da-foto/julgar.py            # só mostra o plano e a estimativa; não chama nada
python3 prototipos/benchmark-da-foto/julgar.py --gastar   # chama os juízes com "ligado": true em juizes.json
python3 prototipos/benchmark-da-foto/pagina.py            # monta pagina.html
```

- Todos os juízes estão com `"ligado": false`. Para rodar, troque para `true` os que entram, o juiz de hoje entre eles, e o `juiz_forte`.
- Estimativa pela tabela de preço: cerca de US$ 2,50 (R$ 14) nos sete juízes. O juiz forte custou cerca de US$ 2,30 (R$ 13) na simulação e custa no máximo US$ 14,50 (R$ 83), se nenhuma combinação barata repetir a foto de hoje nem a de outra combinação. A conta do juiz forte é um chute: o raciocínio dele é obrigatório e cobrado como saída, e nenhuma pesquisa mediu quanto ele gasta por par.
- O gasto do juiz forte conta dentro do teto de US$ 30 da #1042, junto com o dos outros juízes.
- `--teto` (padrão US$ 5) para a rodada quando o gasto chega nele, e nunca passa do `TETO_USD`. O custo é o que o OpenRouter devolve em cada resposta. As respostas ficam em `cache/juiz` e não são pagas duas vezes.
- Para cortar gasto na ordem da #1042: `"so_com_fotos": [24]` no juiz de hoje tira as rodadas dele com 8 e 4 fotos; `"ligado": false` no `juiz_forte` tira o juiz forte, e aí não há finalistas.
- Os pedidos saem com `data_collection: deny` e só levam Frases de teste.

Para encher a página sem gastar: `julgar.py --simular`.

## O que saiu das buscas grátis (60 Frases, 2026-12-10)

| Busca | Cartões sem nenhuma foto | concretos | abstratos | expressões | Fotos ao juiz, média por Cartão |
|---|---|---|---|---|---|
| Openverse como hoje | 2 de 60 | 0 de 20 | 1 de 20 | 1 de 20 | 13,3 |
| Openverse + filtro pelas etiquetas | 44 de 60 | 12 de 20 | 16 de 20 | 16 de 20 | 0,9 |
| Commons pelo conceito (P180) | 30 de 60 | 0 de 20 | 11 de 20 | 19 de 20 | 3,3 |
| Imagem principal (P18) | 35 de 60 | 1 de 20 | 15 de 20 | 19 de 20 | 0,6 |

"Sem nenhuma foto" conta só se a busca trouxe algo, e não se a foto serve.

- **Openverse como hoje:** a consulta de cena e as variações que o motor faz dela (`engine/image_queries.py`), 8 fotos por consulta, até 24, sem filtro. Aqui só as 3 primeiras variações das até 8 do motor.
- **Openverse + filtro pelas etiquetas:** só fotografia; passa quem tem a etiqueta do conceito (de máquina com confiança ≥ 0,9, ou posta por uma pessoa).
- **Commons pelo conceito (P180):** arquivos do Wikimedia Commons marcados como "mostra este conceito" do Wikidata.
- **Imagem principal (P18):** a foto que a comunidade escolheu para o conceito no Wikidata.

O Openverse estava instável: muitos pedidos levaram mais de 10 s e 30 voltaram com erro na primeira passada. O roteiro guarda as respostas boas em `cache/`; rodei de novo até não sobrar erro.

## Escolhas deste protótipo que o dono pode trocar

Tudo fica em `juizes.json`.

- **O juiz forte é o `x-ai/grok-4.7`.** A régua pede um modelo forte de outra família que os candidatos, e a xAI não tem candidato em nenhuma lista curta. É uma escolha provisória, a mesma nos três benchmarks; a alternativa é o melhor Mistral com visão. Vai com o raciocínio em `low`, o menor que ele aceita.
- **Dois finalistas, 10 pares cada.** A régua dá 20 pares à foto e não diz quantos finalistas.
- **4 pares de controle** dos 10 da régua (4 no texto, 2 na imagem gerada). No controle os dois lados mostram a mesma foto de hoje: o juiz de hoje, com temperatura 0, escolhe sempre a mesma.
- **O dono só vê pares em que as duas fotos são diferentes.** Quando a combinação barata escolhe a mesma foto de hoje, isso aparece na tabela como "a mesma foto" e não gasta um par.

## O que fica de fora

- **A cascata de buscas** (tentar a imagem principal, depois o Commons, depois o Openverse): cada combinação usa uma busca só.
- **O juiz em duas etapas da #1038**, com o filtro grátis antes: o filtro pelas etiquetas roda aqui como uma busca à parte.
- **O texto do Cartão:** a consulta de cena, o rótulo em inglês e a dica do conceito são respostas fixas, escritas à mão em `conceitos.json`. Em 5 Termos (hindsight, complacency, совесть, надежда, справедливость) a dica não bateu com nenhuma descrição do Wikidata; 31 das 60 Frases tiveram conceito.
- **A foto cheia do juiz de hoje** vai como o arquivo original, sem a conversão para PNG do motor; acima de 8 MB vai a miniatura.

## Arquivos

- `frases.json`: o conjunto de teste, copiado como está de `research/custo-medido` (#1036). 60 Frases inventadas, em inglês e russo.
- `conceitos.json`: as respostas fixas.
- `rodar.py`, `fontes.py`, `rede.py`: as buscas grátis, com cache e espaçamento. Gravam `resultados.json`.
- `juizes.json`: os juízes, os preços, o juiz forte e os números da régua.
- `julgar.py`: roda as combinações e o juiz forte. Grava `julgamentos.json`.
- `juizes.py` (o pedido pago), `simulado.py` (o sorteio), `regua.py` (finalistas e pares do dono).
- `pagina.py`, `pagina.modelo.html`, `pagina.css`, `pagina.js`: montam `pagina.html`. `buscas.py` monta `buscas.html`.
- `resultados.json`, `julgamentos.json`, `pagina.html`, `buscas.html`: gerados.

Só a biblioteca padrão do Python.
