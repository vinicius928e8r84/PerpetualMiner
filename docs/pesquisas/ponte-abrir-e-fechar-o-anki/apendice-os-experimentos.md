# Apêndice: os Experimentos

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md).

## Onde rodaram

Todos rodaram numa VPS Linux (Ubuntu 24.04.5) em 2026-12-15. O ambiente foi este:

- **O Anki 26.11** foi instalado do PyPI (`aqt==26.11` e `anki==26.11`) num ambiente virtual feito pelo `uv` 0.13.13, com o CPython 3.13.18.
- **O Qt não é o do instalador.** O pacote `aqt` foi instalado sem o extra `qt`, e por isso veio com o PyQt6 6.12.1 e o PyQt6-WebEngine 6.140.1. O instalador do 26.11 fixa o PyQt6 6.11.0 e o Qt 6.11.2 (`qt/pyproject.toml:35-40`). Nos pontos medidos (perfil, sincronização, sinais, instância única, fecho), o código que conta é o do `aqt`, que é o mesmo.
- **Sem tela.** O Anki roda com `QT_QPA_PLATFORM=offscreen`. Não existe app da frente, foco nem barra de tarefas. Por isso nada sobre roubar a tela foi medido aqui ([parte 1](1-abrir-sem-roubar-a-tela.md)).
- **O Anki de teste do repo.** Os Experimentos 1 a 9 usam o `anki-de-teste.py` (`.agents/skills/verify-perpetualminer/scripts/`) com `PM_ANKI_PYTHON` apontando para esse Python. Cada um roda numa pasta descartável (`/tmp/pm-anki-de-teste-*`), com uma `ANKI_SINGLE_INSTANCE_KEY` própria, um `HOME` próprio e o complemento PerpetualMiner empacotado do worktree. O `/health` respondeu `"versao": "0.4.58"`.
- **O Anki roda pelo `aqt.run()`, não pelo instalador.** Os Experimentos 1 a 9 abrem com o comando do harness, que fixa o inglês sem perguntar o idioma. A pasta base vai pela variável `ANKI_BASE`, que o Anki usa quando não há `-b` (`qt/aqt/profiles.py:357-365`, `qt/aqt/__init__.py:712`). O instalador do Windows e o do Mac rodam o mesmo `aqt`, mas dentro do executável do Briefcase ([parte 7](7-o-que-o-codigo-do-repo-ja-faz.md)).
- **Os complementos-sonda.** Alguns Experimentos instalam, na pasta descartável, um segundo complemento só para anotar ganchos do Anki (`profile_did_open`, `sync_will_start`, `appMsg`...), as janelas visíveis e as notas. Esse complemento não vai para o repo: o script o escreve na hora.
- **Nada do dono.** Não há perfil, coleção, Frase nem conta do dono em nenhum Experimento. O servidor de sincronização dos Experimentos 6 e 7 é o que vem no próprio Anki (`python -m anki.syncserver`), em `127.0.0.1`, com usuário e senha de teste.

Para rodar, a partir da raiz do worktree:

```sh
python3 docs/pesquisas/ponte-abrir-e-fechar-o-anki/experimentos/<script> "$PWD" <python do Anki 26.11>
```

Cada script imprime um JSON, e o que saiu está em `experimentos/saidas/`. Os tempos são em segundos, contados a partir de quando o script abre o Anki, a não ser onde diz outra coisa.

## Os Experimentos

- **Experimento 1, a primeira abertura de uma pasta nova** (`e1-a-e4-abrir-e-fechar.py`, saída `e1-a-e4.json`). Abre sem `-p`. O Anki cria o perfil "User 1".
  - O `/health` respondeu em 33,28 s, com `"perfil": null`.
  - O perfil apareceu no `/health` em 37,62 s.
  - O SIGTERM fechou o Anki em 5,33 s, com código 0. Houve uma cópia de segurança nova (`backup-…colpkg`), e o `-wal` não sobrou.
  - O tempo longo deve ser o do cache frio do sistema e do QtWebEngine, mas isso não foi provado.
- **Experimento 2, a segunda abertura, com `-p "User 1"`** (mesmo script). O `/health` respondeu em 10,6 s, e o perfil apareceu em 10,86 s. O SIGTERM fechou em 1,69 s, com código 0 e sem cópia nova.
- **Experimento 3, a segunda instância** (mesmo script). Com o Anki do Experimento 2 aberto em "User 1", um segundo Anki com `-p Outro` saiu em 2,47 s, com código 0. Ele escreveu *"Already running; reusing existing instance."*. O primeiro continuou em "User 1", e a pasta não ganhou o perfil "Outro".
- **Experimento 4, `-p` de um perfil que não existe** (mesmo script). O `/health` respondeu em 5,4 s com `"perfil": null`, e continuou `null` depois de 20 s. O SIGTERM não fechou o Anki em 60 s. O script então parou o grupo de processos do Anki de teste.
- **Experimento 5, o SIGTERM na tela de perfis** (`e5-sigterm-na-tela-de-perfis.py`, saída `e5.json`). Antes, uma abertura normal, para a pasta deixar de ser "primeira vez", porque nela o Anki ignora o `-p`. Depois:
  - O Anki abriu com `-p` de um perfil que não existe.
  - O `/health` deu `{"ok": true, "versao": "0.4.58", "perfil": null}`.
  - Depois do SIGTERM, o Anki continuou aberto por 30 s.
  - O log diz *"Ignored progress func as collection unloaded: <function AnkiQt.onUnixSignal.<locals>.quit …>"*.
- **Experimento 6, sincronizar ao abrir e ao fechar, com o servidor de pé** (`e6-e7-sincronizacao.py`, saídas `e6-e7-rodada-1.json` e `e6-e7-rodada-2.json`). Abre com `-p Teste` e a sincronização automática ligada. Espera a sincronização ao abrir. Depois a sonda grava uma nota com `mw.col.add_note` na linha principal, como a Conexão grava, e o script fecha com SIGTERM.
  - **Rodada 1, ao abrir.** O perfil apareceu no `/health` em 2,32 s, e `sync_will_start` veio em 2,42 s.
    - A caixa "Checking..." ficou visível de 2,70 s a 3,23 s.
    - O `sync_did_finish` veio em 2,92 s, ou seja, a sincronização levou 0,50 s.
    - O balão de "concluída" apareceu em 2,94 s.
  - **Rodada 1, ao fechar.** O SIGTERM foi em 14,41 s, e o Anki saiu 2,15 s depois, com código 0. Desta vez não se viu a caixa "Checking...".
  - **Rodada 2, ao abrir.** O perfil apareceu no `/health` em 2,07 s, e `profile_did_open` e `sync_will_start` vieram em 2,16 s.
    - O `sync_did_finish` veio em 2,26 s, ou seja, a sincronização levou 0,10 s, e a caixa não apareceu.
    - A mídia sincronizou de 2,25 s a 2,53 s.
  - **Rodada 2, ao fechar.** O `profile_will_close` veio em 11,46 s, e a caixa "Checking..." ficou visível de 11,60 s a 12,13 s. O Anki saiu 3,05 s depois do SIGTERM, com código 0.
  - **O resultado.** Nas duas rodadas, o servidor foi de 0 notas para 1. Na rodada 2, a nota local ficou com `usn` = 2.
- **Experimento 7, o mesmo, mas o servidor para antes do fecho** (mesmo script e mesmas saídas). Este é o "sem internet" mais rápido: a conexão é recusada.
  - O Anki saiu 0,83 s (rodada 1) e 1,40 s (rodada 2) depois do SIGTERM, com código 0.
  - O servidor ficou com 0 notas. Na rodada 2, a nota local ficou com `usn` = -1.
  - Na rodada 2, uma `MessageBox` do Anki ficou visível em 12,29 s, e o log diz *"Window should have been closed: <aqt.utils.MessageBox …>"*. O aviso de erro de rede apareceu, mas não segurou o fecho.
- **Experimento 8, a pessoa abre o Anki de novo** (`e8-segunda-instancia.py`, saída `e8.json`). O primeiro Anki abriu no perfil em 4,24 s. Depois, um segundo Anki sem argumentos, com a mesma chave, como um duplo clique no atalho:
  - O segundo saiu em 2,83 s, com código 0, e escreveu *"Already running; reusing existing instance."*.
  - A sonda do primeiro recebeu `appMsg` = `"raise"`, com o estado `deckBrowser`.
  - O primeiro continuou aberto.
- **Experimento 9, fechar por dentro** (`e9-fechar-por-dentro.py`, saída `e9.json`). A sonda chama `mw.close()` na linha principal quando aparece um arquivo-gatilho. Esse é o mesmo caminho do item "Sair" do Anki (`qt/aqt/main.py:1439`).
  - **9a, com o perfil aberto:** o `profile_will_close` veio 0,05 s depois do gatilho, e o Anki saiu em 3,0 s, com código 0.
  - **9b, na tela de perfis**, onde o SIGTERM é ignorado: o Anki saiu em 1,28 s, com código 0.
- **Experimento 10, conferir a pasta base dos roteiros** (`e10-conferir-a-base.py`, saída `e10.json`). Este não monta o Anki de teste do harness nem o complemento PerpetualMiner. Ele faz a base com o `fazer-a-base.py` numa pasta descartável (`/tmp/pesq1123-base-*`, apagada no fim), põe só a sonda e abre o Anki 26.11 com essa base (`ANKI_BASE`) e `-p Teste`. A sonda anota o estado no `profile_did_open` e fecha com `mw.close()`.
  - O Anki abriu direto no perfil "Teste", no estado `deckBrowser`, sem tela de perfis e sem pergunta de idioma.
  - `check_for_updates` e `check_for_addon_updates` deram `false`. `can_auto_sync` deu `false`, porque não há conta.
  - O Anki abriu e fechou em 6,12 s, com código 0, e criou a coleção do perfil "Teste".

## A segunda rodada, com os scripts reorganizados

Depois das rodadas acima, os scripts `e1-a-e4-abrir-e-fechar.py`, `e6-e7-sincronizacao.py`, `e9-fechar-por-dentro.py` e `medir-no-mac.py` foram reorganizados. O motivo é a regra de saúde do código do repo (`saude-do-codigo`, em `scripts/regras/`), que o gancho de antes do push aplica a todo arquivo Python, inclusive os desta pasta. O que cada um mede não mudou: as funções grandes viraram funções com nome, e os passos e as esperas são os mesmos.

Para conferir, os três primeiros rodaram de novo na mesma VPS, em 2026-12-15, entre 08:31 e 08:40 UTC, com o mesmo Anki 26.11. Os scripts que estão nesta pasta são os reorganizados. As saídas novas estão ao lado das antigas, e os resultados se repetiram:

- **Experimentos 1 a 4, segunda rodada** (saída `e1-a-e4-rodada-2.json`).
  - Na primeira abertura, o `/health` respondeu em 16,84 s, e o perfil apareceu em 17,32 s. O SIGTERM fechou em 2,25 s, com código 0, uma cópia de segurança nova e nenhum `-wal` sobrando.
  - Na segunda abertura, com `-p "User 1"`, o `/health` respondeu em 2,69 s, e o perfil apareceu em 2,81 s. O SIGTERM fechou em 1,99 s, sem cópia nova.
  - A segunda instância, com `-p Outro`, saiu em 2,09 s com código 0 e *"Already running; reusing existing instance."*. O primeiro Anki continuou em "User 1", e a pasta não ganhou o perfil "Outro".
  - Com `-p` de um perfil que não existe, o `/health` respondeu em 3,54 s com `"perfil": null`, que continuou `null` depois de 20 s. O SIGTERM de novo não fechou o Anki em 60 s.
- **Experimentos 6 e 7, rodadas 3 e 4** (saídas `e6-e7-rodada-3.json` e `e6-e7-rodada-4.json`).
  - O perfil apareceu no `/health` em 1,96 s e 2,17 s (Experimento 6) e em 3,07 s e 2,3 s (Experimento 7).
  - **Com o servidor de pé (Experimento 6)**, o servidor foi de 0 notas para 1 nas duas rodadas, e a nota local ficou com `usn` = 2. O Anki saiu 4,83 s (rodada 3) e 1,23 s (rodada 4) depois do SIGTERM, com código 0.
  - **O fecho da rodada 3.** A sincronização ao fechar levou 2,25 s, do `sync_will_start` em 11,28 s ao `sync_did_finish` em 13,53 s. A caixa de progresso apareceu em 12,01 s com o título "Syncing...", passou a "Checking..." em 12,86 s e sumiu antes de 14,1 s. O título acompanha a etapa da sincronização (`qt/aqt/sync.py:78-88`, `rslib/src/progress.rs:161-165`). Na rodada 4, a sincronização ao fechar levou 0,06 s, e a caixa não apareceu.
  - **Com o servidor parado (Experimento 7)**, o servidor ficou com 0 notas nas duas rodadas, e a nota local ficou com `usn` = -1. O Anki saiu 1,09 s e 1,38 s depois do SIGTERM, com código 0. O log diz de novo *"Window should have been closed: <aqt.utils.MessageBox …>"*.
- **Experimento 9, segunda rodada** (saída `e9-rodada-2.json`). Com o perfil aberto, o `profile_will_close` veio 0,01 s depois do gatilho, e o Anki saiu em 0,83 s, com código 0. Na tela de perfis, ele saiu em 0,7 s, com código 0.
- **`medir-no-mac.py`** não tem Mac na VPS. A função que mede um jeito de abrir foi conferida com um relógio e sondas simulados, em três casos: o Anki abre e fecha; o Anki não sai com o SIGTERM; o Anki nem aparece. A versão antiga e a reorganizada devolveram o mesmo JSON nos três.

Uma tentativa da segunda rodada do Experimento 9 rodou, por engano, sem a variável `PM_ANKI_PYTHON`. Por isso usou o Anki 26.09.4 da pasta do harness. Ela foi descartada, e o erro do script foi corrigido antes da rodada que conta.

## O que não rodou

- **`medir-no-mac.py`** parou as quatro vezes na proteção de uso do Mac, sem abrir nada ([parte 8](8-nao-provado-e-roteiros-do-mac-e-do-windows.md)). A única sonda que rodou até o fim foi a `--so-conferir`, em 2026-12-15T05:25:52Z. Ela leu o macOS 15.6.1, o Anki 24.11 e nenhum Anki aberto.
- **`medir-no-windows.ps1`** não rodou: o PC Windows não pode ser usado por esta pesquisa. Ele foi só conferido pelo analisador do PowerShell 7.7.1.
