# 1. O que acontece se o Anki abre no meio da leitura

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

**Como o Anki abre a coleção.** Em `rslib/src/storage/sqlite.rs` do 26.11, a função `open_or_create_collection_db` faz quatro coisas:

- põe `busy_timeout` em **0**: não espera nada por uma trava (linha 62);
- põe `locking_mode=exclusive` (linha 64);
- põe `journal_mode=wal` (linha 68);
- registra a collation `unicase` (linha 87).

O 2.1.50 faz o mesmo: `busy_timeout` 0 na linha 45, `exclusive` na 47 e `wal` na 51. Quando o arquivo está travado, o erro `DatabaseBusy` vira `DbErrorKind::Locked`, com o texto *"Anki already open, or media currently syncing."* (`rslib/src/error/db.rs:45` e `:103`). Na interface, `loadCollection` mostra esse erro e volta à tela de perfis (`qt/aqt/main.py:648-669`).

**O que o modo exclusivo quer dizer.** A documentação do SQLite (https://www.sqlite.org/wal.html, seção 8) diz que, em WAL com `locking_mode=EXCLUSIVE` antes do primeiro acesso, o SQLite não usa memória compartilhada (não há `-shm`) e a conexão segura a trava até sair do WAL. Na prática, o arquivo fica travado do momento em que o perfil abre até ele fechar.

**O que `immutable=1` faz.** A documentação (https://www.sqlite.org/uri.html, "immutable") diz que o arquivo é aberto só para leitura e que o SQLite pula toda trava e toda detecção de mudança. Se o arquivo muda mesmo assim, o resultado pode sair errado ou com `SQLITE_CORRUPT`. O código confirma: em `src/pager.c:5031-5038 e 5095-5101`, um arquivo `immutable` é aberto com `SQLITE_OPEN_READONLY` e tratado como arquivo temporário (`tempFile = 1`, `noLock = 1`).

| Experimento (VPS, coleção sintética) | Resultado |
|---|---|
| 2. Anki de teste aberto e com uma nota escrita; leitor `mode=ro` | `database is locked` |
| 2. Mesmo caso; leitor `immutable=1` | lê 3 notas: a 4ª está no WAL e não aparece |
| 2. Um segundo Anki abre a mesma coleção | `DBError: Anki already open, or media currently syncing.` |
| 2. Depois de o Anki fechar | o `-wal` some; os dois leitores leem 4 notas |
| 3. Leitor `mode=ro` no meio de uma leitura (transação aberta); o Anki abre | **o Anki falha ao abrir** (`Anki already open…`); o leitor criou `-shm` e `-wal`, e eles **ficam** na pasta (`-shm` de 32 KB; o Anki apaga o `-wal` ao fechar, mas não o `-shm`) |
| 3. Leitor `immutable=1` no meio de uma leitura; o Anki abre | o Anki abre normal (0,009 s) e escreve; o leitor não cria arquivo nenhum e continua vendo 3 notas |

**Resposta.**

- **O Anki trava o arquivo em modo exclusivo?** Sim, do começo ao fim do perfil aberto.
- **A leitura atrapalha o Anki ao abrir?** Com `mode=ro`, sim: a falha é imediata, porque o `busy_timeout` do Anki é 0. Com `immutable=1`, não: o leitor não toma trava.
- **E no Windows?** As travas do SQLite ficam nos bytes 1.073.741.824 a 1.073.742.335 (a "lock-byte page"). O núcleo do SQLite nunca lê essa página (https://www.sqlite.org/fileformat2.html, "The Lock-Byte Page"), então a leitura não esbarra nas travas obrigatórias do Windows. O Anki faz o mesmo cuidado ao copiar a coleção para o backup: `read_locked_db_file` pula esses 512 bytes (`rslib/io/src/lib.rs:183-209`). Isto está **não provado no Windows**.

