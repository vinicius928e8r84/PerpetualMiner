# Custo medido (#1036)

O roteiro da medição planejada em `docs/pesquisas/custo-medido.md`: 50 Cartões do conjunto de teste (`docs/pesquisas/conjunto-de-teste/`) pelo Envio de verdade, com o `usage` real de cada chamada. Descartável; fica na branch `prototype/custo-medido` e nunca vai para a main.

## Rodar

1. Ponha a chave do projeto da OpenAI em `~/.config/benchmarks-pm.env`, uma linha `OPENAI_API_KEY=sk-...`, e `chmod 600` no arquivo.
2. Da raiz do repo:

   ```
   bash prototipos/custo-medido/medir.sh
   ```

   Em ordem, e parando no primeiro problema:
   - **Ensaio grátis** (US$ 0): 3 Frases com a OpenAI, o Openverse e a voz de mentira; confere que o medidor vê cada etapa, que nenhum pedido sai da máquina e que a trava barra a chamada seguinte ao limite.
   - **Conferência da chave**: `GET /v1/models` (grátis). Chave recusada: para sem gastar.
   - **Ensaio de centavos** (US$ 0,03 a 0,12, trava própria de US$ 0,30): 2 Frases de reserva (en-33, ru-21), de verdade. Confere que os Envios terminam e que toda chamada paga veio com `usage`.
   - **Rodada dos 50** (estimativa US$ 1,55 a 2,15): as 50 Frases com `medir: true`, na ordem do arquivo.
3. No dia seguinte, confira o painel da OpenAI (passos no fim de `saida/paga/resumo.md`) e anote o total:

   ```
   bash prototipos/custo-medido/medir.sh painel 2.13
   ```

Cada etapa também roda sozinha: `medir.sh gratis | centavos | rodada | resumo | painel <US$>`.

## A trava

Antes de cada chamada paga (texto, juiz, imagem, voz de reserva) o medidor soma o gasto de todas as rodadas pagas (`saida/paga/gasto.json`). Em US$ 4 ou mais a chamada não sai: o Envio recebe `openai_no_credit` e o roteiro não manda mais Frases. O que passa do limite é no máximo uma chamada já autorizada, então o total fica abaixo do crédito da conta. O teto do mês da Conexão fica em US$ 4,50, como segunda trava (pela tabela do motor). Rodar de novo depois de uma queda continua de onde parou, sem zerar a soma.

## Os arquivos

- `medir.py`: os modos da linha de comando; `ensaios.py`: o ensaio grátis, o de centavos e a rodada dos 50; `rodada.py`: um Envio por Frase pela Conexão.
- `medidor.py`: troca, só durante a rodada, as funções do motor que chamam a OpenAI, a voz e a rede, grava cada chamada e trava o gasto; `precos.py` e `etapas.py`: o preço pelo `usage` e a etapa de cada chamada.
- `resumo.py`: escreve o `resumo.md`; `chave.py`: lê e confere a chave sem gravá-la.

## O que sai (`saida/`, fora do git)

- `paga/chamadas.jsonl`: uma linha por chamada (Frase, etapa, tentativa, modelo, `usage`, tokens, US$, fotos e bytes mandados ao juiz, qualidade e tamanho da imagem gerada, segundos).
- `paga/cartoes.jsonl`: uma linha por Cartão (desfecho, fonte da imagem, tempo, a conta da tabela do motor).
- `paga/etapas.jsonl`, `paga/rede.jsonl`: tempo de cada etapa do Cartão e de cada pedido de rede (sem corpo).
- `paga/custos/`: o `costs.jsonl` do motor de cada Cartão.
- `paga/rodadas.jsonl`: início e fim (UTC) de cada rodada, para achar a janela no painel.
- `paga/resumo.md`: custo por etapa, distribuição, os 5 mais caros com o motivo, imagem por classe e Idioma, qualidade escolhida pela API, tempos, e as três contas (tabela do motor, medidor, painel).

A chave só vive no cofre da Conexão temporária (apagada no fim); o roteiro confere que ela não aparece em nenhum arquivo de `saida/`.
