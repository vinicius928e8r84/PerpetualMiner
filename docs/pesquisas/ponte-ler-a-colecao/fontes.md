# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md).

**Anki**, em https://github.com/ankitects/anki, nas tags `26.11` e `2.1.50`:

- `rslib/src/storage/sqlite.rs`
- `rslib/src/storage/mod.rs`
- `rslib/src/storage/upgrades/mod.rs`
- `rslib/src/error/db.rs`
- `rslib/src/collection/backup.rs`
- `rslib/src/collection/mod.rs`
- `rslib/io/src/lib.rs`
- `rslib/src/sync/collection/download.rs`
- `rslib/src/import_export/package/colpkg/import.rs`
- `rslib/src/card/mod.rs`
- `rslib/src/stats/graphs/card_counts.rs`
- `ts/graphs/card-counts.ts` (2.1.50)
- `qt/aqt/__init__.py`
- `qt/aqt/main.py`
- `qt/aqt/profiles.py`
- `pylib/anki/db.py`
- `pylib/anki/media.py`
- `Cargo.lock`
- PyPI: https://pypi.org/project/anki/ (wheels `anki==26.11` e `anki==2.1.50`)

**SQLite:**

- https://www.sqlite.org/uri.html (immutable)
- https://www.sqlite.org/wal.html (seções 5, 6 e 8)
- https://www.sqlite.org/fileformat2.html (lock-byte page)
- https://www.sqlite.org/howtocorrupt.html (2.2)
- https://github.com/sqlite/sqlite, `src/pager.c`, `src/os_unix.c` e `src/os_win.c` (master, `955b13ca`)

**Microsoft Learn:**

- `CreateFileW` (`FILE_SHARE_DELETE`)
- `RmGetList`
- `LockFileEx`

**Outras:**

- tempfile 3.27.0: https://github.com/Stebalien/tempfile/blob/v3.27.0/src/file/imp/windows.rs
- XNU: https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/fcntl.h

**Este repo:**

- `complemento/`: `no_anki.py`, `baralhos.py`, `normalizacao.py`, `perfil.py`, `pasta_de_dados.py`, `montagem_da_conexao.py`, `abridor.py`, `conserto_do_anki.py`, `conserto_do_anki_windows.py`
- `docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md`
- `git show 2f3cadc0^:bridge/server.py`
- `git show 2f3cadc0^:bridge/anki_session.py`
- `git diff 46106ba9^1 46106ba9`

