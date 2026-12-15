# 3. O esquema entre o 2.1.50 e o 26.x

Parte da pesquisa [Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](../ponte-ler-a-colecao.md). Os Experimentos citados estão no [apêndice](apendice-os-experimentos.md).

| Dado | 2.1.50 | 26.11 | Fonte |
|---|---|---|---|
| Versão do esquema que o Anki grava | 18 | 18 | `rslib/src/storage/upgrades/mod.rs:5-9` nas duas tags (mínimo 11, máximo 18); Experimento 1: `select ver from col` = 18 nas duas |
| Tabelas e índices | iguais | iguais | Experimento 1: `diff` do `sqlite_master` das duas coleções novas, vazio |
| `cards` | `id, nid, did, ord, mod, usn, type, queue, due, ivl, factor, reps, lapses, left, odue, odid, flags, data` | igual | Experimento 1 |
| `notes` | `id, guid, mid, mod, usn, tags, flds, sfld, csum, flags, data`; os campos vêm em `flds`, separados por `\x1f` | igual | Experimento 1 |
| Baralhos | tabela `decks(id, name COLLATE unicase, …)`; o nome usa `\x1f` no lugar de `::` | igual | Experimento 1 |
| Tipos de nota e campos | `notetypes(id, name COLLATE unicase, …)`, `fields(ntid, ord, name COLLATE unicase, …)` | igual | Experimento 1 |
| Tipo do Cartão | `New=0, Learn=1, Review=2, Relearn=3` | igual | `rslib/src/card/mod.rs:35-40` (2.1.50), `:44-49` (26.11) |
| Maduro | `Review` com `interval >= 21` | igual | 2.1.50: `ts/graphs/card-counts.ts:73-78`; 26.11: `rslib/src/stats/graphs/card_counts.rs:43-48` |
| O complemento | `card_bucket_from_values`: tipo 0 é Novo, tipos 1 e 3 são aprendendo, `ivl >= 21` é Maduro, o resto é Recente | — | `complemento/normalizacao.py:349-356` |
| Cartão em Baralho filtrado | o Baralho de origem fica em `odid` | igual | consulta do complemento, `complemento/no_anki.py:288` |

São três armadilhas para quem lê fora do Anki.

1. **A collation `unicase`.** O Anki a registra ao abrir (`sqlite.rs:87` no 26.11, `:62` no 2.1.50). Sem ela, `order by name` e `where name = ?` em `decks` falham, e a consulta de Cartões por Baralho também, se filtra pelo nome; tudo isso foi provado no Experimento 1. Já `select id, name from decks` e a contagem por tipo e `ivl` funcionam. O `bridge/` antigo escapava disso por sorte: lia `select name from decks` sem ordenar e filtrava no Python.
2. **A coleção rebaixada.** O botão *Downgrade* da tela de perfis grava `ver` 11 (`qt/aqt/profiles.py:329-345`). Nela não há `decks`, `notetypes` nem `fields`. Os Baralhos e os tipos de nota estão em JSON nas colunas `col.decks` e `col.models`, com o nome em `::`. O cabeçalho volta ao journal clássico (bytes 18 e 19 = 1). Foi provado com `close(downgrade=True)` do 26.11. `cards` e `notes` não mudam.
3. **Um esquema novo.** O Anki recusa `ver` acima de 18 com `FileTooNew` (`sqlite.rs:486-491`). A Ponte deve fazer o mesmo, e não tentar ler.

