# 6. O que o código do repo já sabe

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md).

- **O `bridge/` antigo** (`git show 2f3cadc0^:bridge/`):
  - abria a coleção com `mode=ro&immutable=1` (`server.py:442-444`);
  - achava o arquivo pelo perfil configurado ou pelo `glob("*/collection.anki2")` (`:411-413`);
  - lia `select name from decks` e trocava `\x1f` por `::` (`:436-439`).
  - Contava os processos do Anki só no Windows, por PowerShell: nome `anki`, título de janela com "Anki" ou caminho em `AnkiProgramFiles` (`anki_session.py:258-345`). No Mac a lista voltava vazia, então "Anki fechado" era sempre verdade lá.
- **A Poda.** O ticket [Poda: o caso "Anki fechado, lido do arquivo" não existe na Conexão de hoje](https://github.com/vinicius928e8r84/PerpetualMiner/issues/411) foi resolvido pela PR #485 (merge `46106ba9`, 2026-11-16). Ela tirou da extensão três coisas:
  - `FONTE_ARQUIVO = 'collection.anki2'`;
  - `confirmarAnkiFechado`, que pedia `/anki/status` e aceitava `processCount === 0`;
  - as marcas `dadosDe` e `ankiFechado` das leituras guardadas (`lib/vocabulario-da-mineracao.js`, `painel-anki-baralhos.js`, `docs/armazenamento.md`).

  O que a Ponte traz de volta é esse caso, com outra regra de "fechado": a trava, e não a contagem de processos.
- **A Conexão de hoje** lê pela coleção aberta, na linha principal do Anki, com 10 s de limite. Passou disso, devolve `anki_busy` (`complemento/no_anki.py:12, 59-61`). A consulta dos Cartões de um Baralho é `select c.nid, c.type, c.ivl, n.mid, n.flds from cards c join notes n …` (`:288`), e os buckets saem de `normalizacao.py:349-356`.
- **O abridor** abre o Anki com `-p "<perfil>"` (`complemento/abridor.py:184`, no Mac). Segundo a ADR 0016, o 2.1.50 não abre com `-p` de um perfil que não existe.
- **O conserto** identifica o Anki pelo programa que a Conexão anotou (`conserto.executavel`). No Mac, usa `ps` com esse programa e `lsof` na porta da Conexão (`complemento/conserto_do_anki.py:40, 52-60, 68-69`). No Windows, usa `Get-CimInstance Win32_Process`, o caminho igual ao anotado e a cadeia pai→filho com a linha do `aqt.run()` (`complemento/conserto_do_anki_windows.py:23-28, 41-65`). É o melhor critério que o repo tem para dizer "este PID é o Anki", e serve para conferir o PID que a trava devolve.

