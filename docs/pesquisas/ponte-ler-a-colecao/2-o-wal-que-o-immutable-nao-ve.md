# 2. O WAL pendente que o `immutable=1` não vê

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

- O SQLite só procura o `-wal` quando o arquivo não é temporário: `pagerOpenWalIfPresent` começa com `if( !pPager->tempFile )` (`src/pager.c:3418-3446`). Com `immutable=1`, **o WAL é ignorado sempre**.
- Quando a última conexão fecha, o SQLite faz um último checkpoint e apaga o WAL (https://www.sqlite.org/wal.html, seção 6). O Experimento 2 mostra isso com o Anki: depois de fechar, sobra só `collection.anki2`. O Anki também faz `wal_checkpoint(truncate)` antes de cada backup (`rslib/src/storage/sqlite.rs:561`; `rslib/src/collection/backup.rs:41`).
- **Com o Anki fechado normalmente, o arquivo está completo**, e a leitura `immutable` é exata.
- **Com o Anki morto no meio** (Experimento 4, `kill -9`), o `collection.anki2-wal` fica com 41.232 bytes e nenhuma trava. O `immutable` lê 3 notas em vez de 4. Uma **cópia** do arquivo com o `-wal`, aberta normalmente numa pasta temporária, lê 4 notas, e o `pragma quick_check` dá `ok`. O original não é tocado. Depois disso, o Anki de teste reabre, recupera o WAL e fecha limpo.
- **Com o Anki aberto e escrevendo** (Experimento 6): o Anki de teste gravou 1.718 notas em 25 s, o que força checkpoints automáticos, e um leitor `immutable` leu em laço ao mesmo tempo. Das leituras, 14.952 deram certo e 25 falharam com *"database disk image is malformed"*. Isso acontece quando um checkpoint reescreve páginas no meio da leitura. Depois, a coleção estava íntegra (`quick_check` = `ok`, 1.721 notas). O erro é do leitor, não do arquivo.

