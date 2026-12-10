# Prova real em lote

Uma PR de atenção ALTA só mescla com a seção “Prova real” em `PROVADO 100% REAL` (`.github/PULL_REQUEST_TEMPLATE.md`, item 3). Quando várias PRs ALTA esperam na fila, fazer a prova real de cada uma com as mãos do dono custa a mesma sessão no Mac e no Windows várias vezes. A prova em lote faz uma sessão só: a prova real é feita num **commit de lote**, e vale para cada PR cujo head esse commit contém.

## O que o check “Registro da PR” confere

Na seção “Prova real” do corpo da PR, no lugar da linha `Head:`:

```
## Prova real

PROVADO 100% REAL
Lote: <SHA inteiro, de 40 caracteres, do commit de lote>
```

O check (`scripts/ci/registro-da-pr.js`) aceita a seção quando:

1. a frase `PROVADO 100% REAL` está sozinha na linha, e nenhuma linha da seção diz “não coberto” ou “bloqueada” (as mesmas regras da prova de um head só);
2. o commit de lote existe no repositório (ele precisa estar numa branch enviada ao GitHub) e **contém o head exato da PR** (`git merge-base --is-ancestor <head> <lote>`).

O que isso garante: o produto provado de verdade foi o commit que tem o código da PR cujo head ele contém. O que não garante, como em toda prova: que a prova aconteceu (o check lê o artefato e o SHA).

Um commit novo na PR muda o head, e o head novo não está no lote: o check barra, e a prova se refaz num lote novo ou no head. Um lote vale só para os heads que ele contém; uma PR de fora do lote continua pedindo a sua própria prova.

## Com a ferramenta

`scripts/prova/lote.js` faz a montagem, a prova e o registro abaixo numa rodada só, quando a prova real de cada PR é um roteiro de `scripts/prova/roteiros/` (`<n>-conduzir.js`, que sai com 0 e imprime uma linha `ok:` por item):

```sh
node scripts/prova/lote.js --prs 1001,1002              # ensaio: monta o lote, roda os roteiros e mostra o que publicaria
node scripts/prova/lote.js --prs 1001,1002 --publicar   # empurra o branch de lote e publica a prova em cada PR
```

- O lote: o branch `prova/lote-<assunto>` parte da `origin/main`, numa árvore de trabalho à parte, e recebe o head exato de cada PR (`refs/pull/<n>/head`), um merge por PR, na ordem de `--prs`; a mensagem de cada merge anota o SHA. A PR que conflita fica de fora, como “próximo lote”, sem nada publicado nela.
- A prova: no commit de lote, os roteiros que cada PR traz (os `scripts/prova/roteiros/*-conduzir.js` do diff dela) rodam um por vez, com `PM_HEAVY_RUN` antes (padrão `nice -n 10`) e `PM_WORKERS` no ambiente (padrão de `scripts/prova/carga.js`: 1 quando a carga de 1 min passa do número de núcleos, 2 com folga). O navegador é o que o roteiro abre: a extensão só carrega no Chromium do Playwright (`channel: 'chromium'`), e não no `chrome-headless-shell`; esse Chromium carrega a extensão sem janela (o modo novo, `headless: !process.env.HEADED` dos roteiros), então o `xvfb-run` só entra para o roteiro que abre janela numa máquina sem tela: `headless: false` no texto dele, `HEADED`, ou o nome dele em `ROTEIROS_QUE_ABREM_JANELA_POR_UM_AJUDANTE` do `lote.js` (o roteiro cujo ajudante abre o Chromium com janela, como o `981-conduzir.js` pelo `981-bolha.js`, sem `--headless`; o lote não lê o ajudante, então quem escreve um roteiro assim põe o nome dele lá). A nota de cada PR diz a carga, o limitador e os workers.
- O registro: para cada PR do lote, `registrar-na-pr.js prova --lote <SHA>` com `--cobertura total` quando todos os roteiros dela passaram, e `parcial` com o motivo na nota quando um falhou ou a PR não traz roteiro. Antes, a ferramenta relê o head da PR: se ele mudou durante o lote, nada é publicado e a PR vai para o próximo lote.
- A tabela PR, head, resultado e motivo sai no fim e fica em `resultado.md`, nas evidências, com o log e as capturas de cada roteiro.

## Como o lote se monta

Uma branch nova (nunca uma branch das PRs) que parte da `main` e junta os heads por merge, um a um:

```sh
git fetch origin
git switch -c prova/lote-<assunto> origin/main
git merge --no-ff <head da PR 1>      # um merge por PR, na ordem em que elas vão mesclar
git merge --no-ff <head da PR 2>
git push -u origin prova/lote-<assunto>
git rev-parse HEAD                    # o SHA do commit de lote
```

Conflito só se resolve quando é mecânico (o mesmo trecho mudado de formas que não se tocam, a linha de base das regras). Um conflito que muda comportamento pede decisão do dono, e as PRs em conflito não entram no mesmo lote.

## Como a prova se registra

Depois da prova real no commit de lote, para **cada** PR do lote:

```sh
node scripts/ci/registrar-na-pr.js prova --pr <N> --lote <SHA do commit de lote> --cobertura total --nota <arquivo com o que foi provado e como>            # ensaio
node scripts/ci/registrar-na-pr.js prova --pr <N> --lote <SHA do commit de lote> --cobertura total --nota <arquivo com o que foi provado e como> --publicar
```

O comando troca a seção “Prova real” inteira: uma linha que estava debaixo desse título (um `Closes <URL>` ou um `Prova que falta:`) some junto, então essas linhas ficam fora da seção antes de rodar o comando. Sem `--publicar` é um ensaio: mostra o texto e o que o check diria.

O comando recusa, sem escrever nada, o lote que não contém o head da PR (e diz para baixar o lote com `git fetch origin`). A edição do corpo roda o check de novo.

A prova que não cobriu tudo usa `--cobertura parcial`, que escreve `BLOQUEADA-Mac-Windows` e não passa.
