# 4. A leitura do arquivo: o que a pesquisa da coleção não cobre

Parte da pesquisa [O que a Conexão com o Anki faz hoje que precisa do Anki aberto, rota a rota](../ponte-o-que-precisa-do-anki.md). Os arquivos citados sem pasta estão em `complemento/`; os scripts citados estão [nesta pasta](./) e no [apêndice](experimentos.md).

- **Os números e o Vocabulário saem iguais.** A parte A (`vocab_pela_anki.py`) criou 5 notas inventadas em `PerpetualMiner::Inglês` e `::Extra`, com os Cartões em pontos diferentes:
  - um Novo;
  - um aprendendo (`type` 1);
  - um Recente (`ivl` 5);
  - dois Maduros (`ivl` 30 e 21).

  Ela calculou tudo pelo caminho de hoje, com um `mw` falso. A parte B (`vocab_pelo_arquivo.py`) rodou o mesmo `baralhos.py` com um `LeitorDoArquivo`, em Python **sem a biblioteca `anki`** (`sys.modules["aqt"] = None`; no fim, `"anki" in sys.modules` era `False`). Esse leitor:
  - abre uma conexão `mode=ro&immutable=1` por consulta e a fecha logo;
  - registra a colação;
  - troca `\x1f` por `::`;
  - usa o SQL de `no_anki.py:287-290`.

  Resultado: o JSON foi **igual** (sem o `generatedAt`) no SQLite 3.45.1 e no 3.54.1. Os números foram: 5 Cartões, 1 Novo, 1 aprendendo, 1 Recente, 2 Maduros e `maturePct` 50,0. O Vocabulário teve 17 palavras, 6 delas Maduras: `it`, `forward`, `he`, `look`, `looked` e `we`. **Não testado:** um Cartão num Baralho filtrado (`odid`). O SQL já o conta, mas o caso não estava na coleção.
- **A colação `unicase` depende do SQLite** (`colacao_unicase.py`, `fields_354.py`):

  | Leitura, sem colação registrada | SQLite 3.45.1 | SQLite 3.54.1 |
  |---|---|---|
  | `select id, name from decks` | ok | ok |
  | `select id, name from notetypes` | ok | ok |
  | `select … from fields` (qualquer uma, até `select ntid, ord`) | ok | **`no query solution`** |
  | `select … from templates` | ok | **`no such collation sequence: unicase`** |
  | `count(*)` em `decks` ou `fields` | erro de colação | erro de colação |
  | `where name = ?` ou `order by name` | erro de colação | erro de colação |
  | o `join` de `cards` com `notes` (`no_anki.py:287`) | ok | ok |
  | qualquer uma das acima, **com** `create_collation("unicase", …)` | ok | ok |

  A colação do Anki é `UniCase::new(s1).cmp(&UniCase::new(s2))` (`rslib/src/storage/sqlite.rs:37-39`), registrada em `sqlite.rs:87`. Uma colação em Python com `casefold` serve para a consulta rodar. Para comparar nomes, o certo é filtrar no código.
- **O rastro do leitor `mode=ro`**, que a regra 1 da pesquisa da coleção já aponta, foi confirmado aqui com os tamanhos. Numa coleção fechada e descartável, uma consulta com `mode=ro` deixou ao lado dela um `collection.anki2-wal` de **0 byte** e um `collection.anki2-shm` de 32 768 bytes. O arquivo principal ficou com o mesmo sha256. As leituras com `mode=ro&immutable=1` (`fields_354.py`, `vocab_pelo_arquivo.py`, `previa_fora.py`) não deixaram nada. Como esse `-wal` tem 0 byte, a regra 4 daquela pesquisa, que olha o tamanho, não o confunde com um Anki que fechou mal.
- **A coleção rebaixada** (`rebaixada.py`, confirmando a parte 3 da pesquisa da coleção): depois de `close(downgrade=True)`, o arquivo fica com `ver` 11, `journal_mode` `delete` e sem a tabela `decks`. O `join` de `cards` com `notes` ainda roda. Ao abrir de novo com a biblioteca, o arquivo volta ao `ver` 18.

## Os perfis sem o `mw`

- O `ProfileManager` do aqt guarda os perfis em `<base>/prefs21.db`. Ele o abre com `anki.db.DB(path)` (`qt/aqt/profiles.py:409`), ou seja, `sqlite3.connect(path, timeout=0)` (`pylib/anki/db.py:27-28`). A lista sai de `select name from profiles where name != '_global'` (`profiles.py:165`).
- A pasta base vem de `-b`, depois de `ANKI_BASE`, depois do padrão (`profiles.py:357-380`). A coleção fica em `<base>/<perfil>/collection.anki2` (`profiles.py:308-321`).
- **Com o banco aberto pelo Anki, outro processo lê a lista.** O `prefs_aberto.py` usou `anki.db.DB`, como o aqt. Um leitor `sqlite3 mode=ro` em outro processo leu `[('Perfil A',), ('Perfil B',)]` com o banco parado e também durante uma escrita sem `commit`.
- **Um leitor no meio de uma transação atrapalha o Anki.** O `prefs_na_abertura.py` usou a classe real `aqt.profiles.ProfileManager` do aqt 26.11, numa pasta base descartável:
  - sem leitor, a lista e o `pm.save()` funcionaram;
  - com um leitor no meio de uma transação de leitura (`begin; select`), a lista funcionou, mas o `save()` falhou com `OperationalError: database is locked`;
  - com o leitor fechado, voltou a funcionar.

  O Anki chama `pm.save()` ao descarregar o perfil (`qt/aqt/main.py:576-580`). A regra é a mesma da coleção: abrir, ler e fechar. **Não provado:** o que o Anki faz quando esse `save()` falha.
- Se o `prefs21.db` não tem nenhum perfil, `profiles()` cria um (`profiles.py:163-172`). A Ponte, que só lê, veria a lista vazia.
