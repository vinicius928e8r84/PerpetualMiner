# Ler a coleção do Anki com o Anki fechado, e saber se ele está aberto

Pesquisa do ticket [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122), do [Mapa: a Ponte, a Conexão com o Anki fora do Anki, no Mac e no Windows](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118). Só pesquisa: nada foi implementado.

Tudo foi lido em **2026-12-15**. As versões lidas foram estas:

- o Anki **26.11**: tag `26.11`, commit `3bd44804`, de 2026-12-09, a última tag no dia da leitura;
- o Anki **2.1.50**: tag `2.1.50`;
- o SQLite: `master`, commit `955b13ca`, de 2026-12-14;
- o tempfile 3.27.0, a versão no `Cargo.lock` do Anki 26.11;
- o `bsd/sys/fcntl.h` do XNU: `main`, commit `f6217f891a`.

Os experimentos rodaram na VPS (Linux, SQLite 3.45.1 do Python do sistema). Usaram as bibliotecas `anki==26.11` e `anki==2.1.50` do PyPI, que trazem o mesmo backend Rust do Anki de mesa, sobre uma **coleção sintética** com três notas inventadas. Nenhum dado do dono foi usado. O Mac e o PC com Windows não foram usados. O que só eles provam está marcado **não provado**, e o Windows tem um [roteiro para o chief](ponte-ler-a-colecao/8-nao-provado-e-roteiro-do-windows.md). Os experimentos citados estão no [apêndice](ponte-ler-a-colecao/apendice-os-experimentos.md).

## Resposta curta: a regra de leitura

1. **Abrir sempre com `file:<...>/collection.anki2?mode=ro&immutable=1`, ler e fechar.** Nunca deixar a conexão aberta. Nunca usar `mode=ro` sem `immutable=1`: essa leitura trava o arquivo. Se o Anki abre o perfil no meio dela, ele falha com *"Anki already open, or media currently syncing."* e volta para a tela de perfis. Ela ainda deixa `collection.anki2-shm` e `collection.anki2-wal` na pasta do perfil. As duas coisas foram provadas (Experimentos 2 e 3).
2. **Ler o arquivo só quando a coleção do Perfil do Anki marcado não está aberta.** O sinal para isso é a **trava do SQLite no próprio arquivo**, não o nome do processo. Enquanto o perfil está aberto, o Anki segura uma trava exclusiva no `collection.anki2` dele o tempo todo (`locking_mode=exclusive`). No Mac, `fcntl(F_GETLK)` nos bytes de trava diz se há trava e qual PID a segura, sem tomar trava nenhuma. Isso foi provado no Linux (Experimento 5) e é a mesma API POSIX no Mac, mas **não foi rodado no Mac**. O PID se confere com o programa do Anki que a Conexão já anota, o mesmo critério do conserto. No Windows, o candidato é o Restart Manager (`RmGetList`); está **não provado**, e o roteiro está na [parte 8](ponte-ler-a-colecao/8-nao-provado-e-roteiro-do-windows.md).
3. **Com o perfil aberto, não ler o arquivo.** A leitura vai pela Conexão, de dentro do Anki, ou mostra a última leitura com a sua idade. Com o Anki aberto, o arquivo está atrasado: o que está no WAL não aparece. A leitura `immutable` ainda pode falhar com *"database disk image is malformed"*; foram 25 em 14.977 leituras no Experimento 6. A coleção não se estraga com isso.
4. **Conferir antes e depois de ler.**
   - **Antes:** um `collection.anki2-wal` com tamanho maior que zero e **sem** trava quer dizer que o Anki fechou mal (queda, kill ou falta de luz). O `immutable=1` não lê o WAL e devolve dado velho; no Experimento 4 foram 3 notas em vez de 4. A saída é copiar `collection.anki2` e o `-wal` para uma pasta temporária e ler a cópia (4 notas, `quick_check` = ok). A outra é pedir "abra o Anki uma vez".
   - **Depois:** se a trava apareceu, ou se o tamanho ou o mtime do arquivo mudaram durante a leitura, a leitura é descartada e repetida.
5. **O esquema é o mesmo do 2.1.50 ao 26.11.** O `diff` do `sqlite_master` de uma coleção nova em cada versão saiu vazio, e as duas estão no `ver` 18. **Maduro** é o Cartão de revisão (`type` 2) com `ivl >= 21` nas duas versões, e o complemento já conta assim. São três armadilhas:
   - (a) as colunas `name` de `decks`, `notetypes` e `fields` usam `COLLATE unicase`, uma collation que só o Anki registra. Comparar ou ordenar por nome com o `sqlite3` puro falha com *"no such collation sequence: unicase"* (provado). A saída é ler `id` e `name` e filtrar no código.
   - (b) uma coleção rebaixada pelo botão *Downgrade* (`ver` 11) não tem as tabelas `decks`, `notetypes` nem `fields`. Os Baralhos ficam no JSON de `col.decks`, com `::` em vez de `\x1f` (provado).
   - (c) um `ver` maior que 18 vem de um Anki mais novo e não deve ser lido.
6. **Pastas:** a coleção fica em `<base>/<nome do perfil>/collection.anki2`, e a mídia em `<base>/<nome do perfil>/collection.media/`.
   - A base vem de `-b`, depois de `ANKI_BASE`, depois do padrão: `%APPDATA%\Anki2` no Windows e `~/Library/Application Support/Anki2` no Mac.
   - O Perfil do Anki marcado fica em `<base>/addons21/<pasta do complemento>/user_files/perfil.json`.
   - Sozinha, a Ponte não tem como saber de um `-b` ou de um `ANKI_BASE`.
7. **Risco de corromper a coleção: nenhum pela leitura `immutable`.** O SQLite abre o arquivo só para leitura e não toma trava. Sobra um risco, que é só do Windows e está **não provado**: enquanto a Ponte tem o arquivo aberto, o Anki não consegue *substituir* a coleção. Isso acontece no download completo do AnkiWeb, ao importar um `.colpkg` e ao restaurar um backup. Daí a regra 1: abrir, ler, fechar.

## As partes

- [1. O que acontece se o Anki abre no meio da leitura](ponte-ler-a-colecao/1-o-anki-abre-no-meio-da-leitura.md)
- [2. O WAL pendente que o `immutable=1` não vê](ponte-ler-a-colecao/2-o-wal-que-o-immutable-nao-ve.md)
- [3. O esquema entre o 2.1.50 e o 26.x](ponte-ler-a-colecao/3-o-esquema-do-2-1-50-ao-26.md)
- [4. Os perfis, o perfil marcado e a `collection.media`](ponte-ler-a-colecao/4-perfis-perfil-marcado-e-midia.md)
- [5. Como saber se o Anki está aberto, e em que perfil](ponte-ler-a-colecao/5-saber-se-o-anki-esta-aberto.md)
- [6. O que o código do repo já sabe](ponte-ler-a-colecao/6-o-que-o-codigo-do-repo-ja-sabe.md)
- [7. Riscos: dado velho e coleção corrompida](ponte-ler-a-colecao/7-riscos-dado-velho-e-corrupcao.md)
- [8. Não provado, e o roteiro do Windows (para o chief)](ponte-ler-a-colecao/8-nao-provado-e-roteiro-do-windows.md)
- [Fontes (todas lidas em 2026-12-15)](ponte-ler-a-colecao/fontes.md)
- [Apêndice: os experimentos](ponte-ler-a-colecao/apendice-os-experimentos.md)
