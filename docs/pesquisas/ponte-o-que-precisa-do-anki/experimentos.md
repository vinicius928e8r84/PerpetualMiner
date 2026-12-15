# Apêndice: os experimentos

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md).

Os scripts estão [nesta pasta](./), ao lado deste arquivo. Todos rodaram em 2026-12-15, na VPS, contra coleções descartáveis.

| Script | O que mostrou |
|---|---|
| `ponte_sem_aqt.py` | A biblioteca `anki` 26.11, sem aqt e sem PyQt6, faz as leituras da Conexão na coleção e as gravações do Envio e da Frente. O mesmo script mostra a trava: com a coleção aberta, outro `Collection()` falha (`Anki already open`), o `mode=ro` falha (`database is locked`) e o `immutable=1` falha (`no such table: notes`, porque os dados ainda estão no WAL). Com a coleção fechada, os três leem 2 notas. |
| `criar_colecao.py` | Cria a coleção descartável dos outros testes, com 2 notas, e a fecha. |
| `sqlite_cru.py` | Mostra o que o `sqlite3` puro lê com o Anki fechado: `ver` 18, `journal_mode` `wal`, os Baralhos com `\x1f`, o guid e o `join` de `cards` com `notes`; comparar por nome falha sem colação. Usa `mode=ro`, de propósito, e por isso deixa `-wal` e `-shm` na pasta. |
| `colacao_unicase.py`, `fields_354.py` | Montam a tabela da colação por versão do SQLite. O primeiro usa `mode=ro` (sem e com a colação); o segundo, `mode=ro&immutable=1`. |
| `vocab_pela_anki.py`, `vocab_pelo_arquivo.py` | Os números e o Vocabulário, pelo `mw` e pelo arquivo: o mesmo JSON. |
| `previa_fora.py` | A prévia da nota gravada, lida do arquivo e renderizada numa coleção própria: igual. |
| `tempo_da_previa.py` | O tempo de importar, de abrir uma coleção e da prévia. |
| `leitor_segura.py` | Um leitor `mode=ro` que já fez uma consulta, ou está no meio de uma, impede o `Collection()` de abrir (`Anki already open`). Conectado sem consulta, ou fechado, não impede. Com `immutable=1`, nunca impede. Confirma a regra 1 da pesquisa da coleção. |
| `abrir_muda_o_arquivo.py` | Abrir e fechar com a biblioteca, sem gravar, não muda o arquivo. |
| `rebaixada.py` | A coleção rebaixada perde `decks`, e a biblioteca a reabre no `ver` 18. |
| `fazer_imagens.py`, `qt_sem_app.py`, `pillow_fora.py` | GIF, JPEG, WEBP e PNG com transparência viraram PNG e JPEG pelo `AdaptadorQt`, sem `QApplication` e sem `DISPLAY` (`QCoreApplication.instance()` ficou `None`, só no Linux), e pelo `AdaptadorDoPillow`. |
| `prefs_aberto.py`, `prefs_na_abertura.py` | A lista de perfis sai do `prefs21.db` com o Anki aberto, e uma transação de leitura aberta faz o `pm.save()` do Anki falhar. |

Como rodar: crie a coleção com `criar_colecao.py <worktree> <pasta vazia>` e passe o caminho aos outros. O uso de cada script está na docstring dele, na linha `Uso:`. Os que importam `anki` ou `aqt` pedem o ambiente com a biblioteca; o `vocab_pelo_arquivo.py` e o `sqlite_cru.py` rodam com o `python3 -I` do sistema.
