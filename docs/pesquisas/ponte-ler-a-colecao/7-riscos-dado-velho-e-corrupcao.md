# 7. Riscos: dado velho e coleção corrompida

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md).

| Situação | Leitura `immutable=1` | Risco | Como evitar |
|---|---|---|---|
| Anki fechado normalmente | exata | nenhum | — |
| Anki fechado mal (sobra `-wal` > 0, sem trava) | **velha**: perde o que estava no WAL | dado velho | ler uma cópia de `.anki2` + `-wal` numa pasta temporária, ou pedir "abra o Anki uma vez" |
| Perfil marcado aberto (trava do Anki) | velha, e às vezes "malformed" | dado velho ou leitura falha; o arquivo fica íntegro | não ler o arquivo: a leitura vai pela Conexão ou mostra a última leitura com a idade |
| O Anki abre durante a leitura | o Anki abre normal; a leitura pode ficar parcial se um checkpoint cair nela | dado misturado | sondar a trava e conferir tamanho e mtime depois; se mudou, descartar e repetir |
| Leitura com `mode=ro`, sem `immutable` | — | **o Anki falha ao abrir**; sobram `-shm` e `-wal` na pasta | proibido |
| Windows: arquivo aberto pela Ponte quando o Anki *substitui* a coleção (download completo, importar `.colpkg`, restaurar backup) | — | **o Anki falha nessa ação** (hipótese) | abrir, ler e fechar em segundos; [roteiro W1](8-nao-provado-e-roteiro-do-windows.md) |
| Escrever na coleção, ou copiar de volta | — | corrupção | a Ponte nunca escreve; a cópia só serve para ler e vive numa pasta temporária |

**A hipótese do Windows.** O SQLite abre o arquivo com `FILE_SHARE_READ | FILE_SHARE_WRITE`, sem `FILE_SHARE_DELETE` (`src/os_win.c:4458-4462`). Sem esse flag, ninguém consegue apagar nem renomear o arquivo por cima ("Delete access allows both delete and rename operations", na página do `CreateFileW` no Microsoft Learn). O Anki substitui a coleção com `atomic_rename` (`rslib/io/src/lib.rs:255-262`; usado em `rslib/src/sync/collection/download.rs:47` e em `rslib/src/import_export/package/colpkg/import.rs:58`). O `atomic_rename` usa o `persist` do tempfile, que no Windows é `MoveFileExW(…, MOVEFILE_REPLACE_EXISTING)` (tempfile 3.27.0, `src/file/imp/windows.rs:92-118`). No Mac, renomear por cima de um arquivo aberto funciona; a Ponte só continuaria lendo o arquivo velho até fechar.

