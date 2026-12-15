# 3. A biblioteca `anki` e o PyQt fora do Anki: ler e desenhar a prévia

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15. Os experimentos rodaram na VPS (Linux x86_64), com os scripts [desta pasta](./). Os comandos e as saídas inteiras estão no [apêndice](apendice-os-experimentos.md).

## Resumo

- **A biblioteca `anki` serve fora do Anki; o aqt e o PyQt não fazem falta.** A [Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1119) já provou o essencial (a [parte 3 dela](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1119/docs/pesquisas/ponte-o-que-precisa-do-anki/3-a-biblioteca-anki-e-a-previa.md)):
  - a `pylib/anki` não importa o `aqt`;
  - a prévia sai idêntica numa coleção própria da Ponte;
  - o Pillow substitui o Qt na imagem.

  Esta parte acrescenta o que muda com **um Python portátil, sem instalação**, e o que cada sistema precisa.
- **O Python da Ponte não precisa de `venv` nem de `pip`.** Uma pasta com os pacotes abertos e `python -I -S <script> <pasta>` bastam (provado no Linux). O pacote `anki` é `cp310-abi3`: o mesmo arquivo serve do Python 3.10 ao 3.14 (lido nos nomes do PyPI).
- **A biblioteca nunca abre a coleção da pessoa.** Com o arquivo aberto pela biblioteca, o Anki não abre o perfil (provado de novo aqui). A leitura da coleção da pessoa segue a regra da [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122), pelo `sqlite3`, com a colação `unicase` registrada.
- **O único módulo nativo que não dá para tirar é o `anki._rsbridge`.** O protobuf e o charset_normalizer têm versão em Python puro, e o `orjson` é opcional na biblioteca. O Pillow é nativo, mas só entra se a Ponte converter imagens. Isso importa para o Controle Inteligente de Aplicativos do Windows ([parte 4](4-as-tres-alternativas.md)).

## O que a Ponte precisa da biblioteca

| Tarefa | Com o quê | Precisa da biblioteca `anki`? |
|---|---|---|
| ler o Vocabulário, os números, os tipos de nota e os perfis | `sqlite3` da biblioteca padrão, `mode=ro&immutable=1`, colação `unicase` (regra da [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122)) | não |
| decodificar o `config` dos modelos (frente, verso) | `anki.notetypes_pb2` | **sim**, só a parte em protobuf |
| desenhar a prévia | `new_note` + `ephemeral_card(0).render_output()` numa coleção **própria e descartável** (`complemento/cartoes_do_anki.py`) | **sim**, com o `_rsbridge` |
| converter a imagem | Pillow (`AdaptadorDoPillow`, `engine/image_utils.py:98`) | não |
| gravar Cartões | o Anki aberto, pela Conexão (opção C do dono, no [Mapa](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118)) | não, na Ponte |

## Sem `venv`: uma pasta e `-I -S`

O `previa_portatil.py` cria uma coleção de rascunho numa pasta temporária, cria um tipo de nota inventado e desenha um Cartão efêmero, pelo mesmo caminho de `complemento/cartoes_do_anki.py`. Ele recebe a pasta dos pacotes como argumento e a põe no `sys.path`. Rodou com o Python 3.14.11 da python-build-standalone (PBS), **sem `site`** (`-S`) e isolado (`-I`):

```
python 3.14.11 em /tmp/pesq1120/dl/pbslinux314/x/python/bin/python3.14
anki 26.11 | sqlite 3.55.0 | site carregado: False | Qt carregado: False
frente: <div class=f>uma frase inventada</div>
verso: <div class=f>uma frase inventada</div><hr id=answer>an invented sentence
```

- **A pasta `pacotes314`** é só os 13 pacotes do `pip download anki==26.11` abertos, sem `pip install`. Ocupa 35.095.761 bytes no Linux.
- **O executável pode ter outro nome.** Uma cópia do `python3.14` renomeada para `Ponte` rodou a mesma prévia, com `sys.prefix` certo (provado no Linux). Isso importa para o nome que o Mac mostra no painel de itens de login ([parte 4](4-as-tres-alternativas.md)).
- **No Windows, o comando é o mesmo.** O roteiro do Windows roda `python.exe -I -S previa_portatil.py <pasta>` no Python embutível (W3, **não provado** até o chief rodar).
  - A documentação do embutível sugere outro jeito, que dá no mesmo: listar as pastas no arquivo `._pth` que vem com ele. Segundo a [documentação do Python 3.14](https://docs.python.org/3/using/windows.html), em "Finding modules": "This will ignore paths listed in the registry and environment variables, and also ignore site unless import site is listed."

**O tempo** (três rodadas cada, VPS; importar / abrir a coleção de rascunho / desenhar, em segundos):

| Python | Rodada 1 | Rodada 2 | Rodada 3 |
|---|---|---|---|
| `venv` 3.13 com `anki` | 1,57 / 0,31 / 0,028 | 0,62 / 0,07 / 0,002 | 0,46 / 0,08 / 0,003 |
| `venv` 3.14.10 com `anki` | 1,18 / 0,03 / 0,004 | 0,71 / 0,05 / 0,004 | 0,44 / 0,07 / 0,003 |
| PBS 3.14.11, `-I -S`, pasta solta | 0,34 / 0,09 / 0,009 | 0,51 / 0,10 / 0,003 | 0,40 / 0,05 / 0,003 |
| PyInstaller, pasta (`onedir`) | 0,82 / 0,16 / 0,015 | 0,26 / 0,11 / 0,006 | 0,23 / 0,12 / 0,008 |
| PBS 3.14.11, mínimo de nativos | 3,28 / 0,26 / 0,009 | 0,81 / 0,25 / 0,023 | 1,16 / 0,06 / 0,005 |

Com o disco frio, importar chegou a 4,73 s numa rodada isolada e a 3,84 s noutra. A memória máxima ficou entre 54 e 62 MB. A prévia em si leva milésimos; o custo é importar a biblioteca, uma vez, quando a Ponte sobe.

## Por que a biblioteca nunca abre a coleção da pessoa

O `trava_da_biblioteca.py` abre uma coleção sintética num processo filho e tenta abri-la de novo no pai, como o Anki faria ao abrir o perfil:

```
filho abriu
o segundo processo falhou: DBError Anki already open, or media currently syncing.
depois que o filho fechou, abriu normalmente
```

É o mesmo resultado da [parte 3 da Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1119/docs/pesquisas/ponte-o-que-precisa-do-anki/3-a-biblioteca-anki-e-a-previa.md). Lá, a causa está no código: `locking_mode exclusive`, em `rslib/src/storage/sqlite.rs:62, 64`. Então:

- a biblioteca só abre **a coleção de rascunho da Ponte**, numa pasta da Ponte;
- a coleção da pessoa é lida pelo `sqlite3`, pela regra da [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122) (`immutable=1`, só sem trava, conferindo o WAL);
- **a versão da biblioteca da Ponte não precisa ser a do Anki da pessoa.** A prévia recria o tipo de nota na coleção de rascunho. O esquema do arquivo é o 18 do 2.1.50 ao 26.11 (mesma pesquisa, parte 3).

## O SQLite de cada Python e a colação `unicase`

A [Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1119) achou que, no SQLite 3.54.1, **qualquer** `select` nas tabelas `fields` e `templates` falha sem a colação `unicase`, e deixou para esta pesquisa saber qual SQLite vem no Python da Ponte.

| Python | SQLite | Fonte |
|---|---|---|
| python.org embutível 3.14.11 (Windows) | 3.50.4 | `sqlite3.dll` lido no zip |
| Anki 26.11 (Mac e Windows) | 3.50.4 | lido no `.dmg` e no `.msi` ([parte 1](1-o-python-que-o-anki-traz.md)) |
| PBS 3.14.11 (20261211) | 3.55.0 | rodado no Linux |
| PBS 3.13.18 do `uv` | 3.54.1 | a pesquisa da Pesquisa: o que a Conexão com o Anki faz hoje… |
| Python do sistema na VPS (3.12.3) | 3.45.1 | rodado |

O `colacao_unicase.py` daquela pesquisa rodou numa coleção sintética com uma nota, criada por `colecao_com_nota.py`. O SQLite 3.50.4 foi compilado aqui da fonte oficial e carregado pelo Python do sistema:

| Consulta, sem a colação | 3.45.1 | 3.50.4 | 3.55.0 |
|---|---|---|---|
| `select id, name from decks` | ok | ok | ok |
| `select ntid, ord, name from fields` | ok | ok | **erro** `no query solution` |
| `select name, config from templates where ntid = ? order by ord` | ok | ok | **erro** `no such collation sequence: unicase` |
| `select id from decks where name = ?` | **erro** | **erro** | **erro** |
| `select name from notetypes order by name` | **erro** | **erro** | **erro** |

Com a colação registrada, as seis consultas passaram nas três versões. **A regra não muda com o Python escolhido: registrar a `unicase` em toda conexão.** O 3.50.4 do teste foi compilado com opções nossas, e não com as do python.org; que o `sqlite3.dll` do embutível se comporte igual é inferência. O roteiro do Windows roda a prévia nele, mas não esta consulta.

## Os módulos nativos

A prévia carrega estes módulos nativos da pasta de pacotes (`modulos_nativos.py`):

- **com os 13 pacotes como vêm do PyPI:** `anki._rsbridge`, `charset_normalizer.cd`, `charset_normalizer.md`, `google._upb._message` (o protobuf nativo, `upb`) e `orjson.orjson`. As linhas `requests.packages.*` são apelidos dos mesmos arquivos do charset_normalizer;
- **com o protobuf e o charset_normalizer em Python puro e sem o `orjson`:** só `anki._rsbridge`. A prévia saiu igual. A biblioteca avisou `orjson is missing; DB operations will be slower` (`pylib/anki/utils.py:27-32`, tag 26.11), e o protobuf respondeu `python`.

| Pasta | Tamanho no Linux | Nativos |
|---|---|---|
| os 13 pacotes como vêm | 35.095.761 bytes | 5 |
| mínimo de nativos (`protobuf-7.37.0-py3-none-any.whl`, `charset_normalizer-3.5.3-py3-none-any.whl`, sem `orjson`) | 33.824.833 bytes | 1 |

No Windows, os mesmos 12 pacotes do mínimo somam 10.558.270 bytes compactados e 30.664.919 bytes abertos.

O tempo do mínimo de nativos está na tabela acima. Ele importou mais devagar nas três rodadas (0,81 a 3,28 s). A diferença é pequena para um programa que importa uma vez ao subir, mas não foi medida com coleção grande.

## O Qt fora do Anki: funciona, e não vale o peso

O `qt_sem_anki.py` repete as chamadas de `complemento/imagem_qt.py` (QBuffer, QImageReader, `QImage.save`) sem `QApplication`, com `QT_QPA_PLATFORM=offscreen`:

- **funcionou:** Qt 6.12.0 e PyQt 6.12.1, PNG para JPEG de 677 bytes;
- **pesa:** importar o `aqt.qt` levou 3,41 s e carregou o QtWebEngine; a memória máxima foi 113 MB; o PyQt6 ocupa 554.237.308 bytes aberto. O `aqt` 26.11 pede o PyQt6 6.11.0 no extra `qt`, e a versão rodada aqui foi outra;
- **no Mac e no Windows: não provado.**

O mesmo trabalho com o Pillow 13.0.0 (`imagem_portatil.py`, `-I -S`):

```
python 3.14.11 | Pillow 13.0.0 | site carregado: False
PNG -> JPEG: 678 bytes, começa com ffd8ff
Qt carregado: False | importar: 0.58 s
```

| Pillow 13.0.0, cp314 | Compactado | Aberto |
|---|---|---|
| Linux x86_64 | 7.142.574 bytes | 20.413.861 bytes |
| Windows x64 | 7.281.830 bytes | 14.866.857 bytes |
| Mac arm64 | 4.852.269 bytes | 11.966.894 bytes |

**O PyQt também não daria para usar o do Anki.** No Windows, ele está dentro da pasta do Anki, com o problema de arquivos presos da [parte 2](2-o-caminho-depois-de-atualizar-o-anki.md). Fora do Anki, ele teria de vir com a Ponte, e seriam mais de 500 MB para converter uma imagem.

## O pacote `anki` por sistema e por Python

O PyPI tem o `anki` para os dois sistemas (lido na página JSON de cada versão):

- **26.11:** `cp310-abi3`, para `macosx_12_0_arm64`, `macosx_12_0_x86_64`, `win_amd64` e `win_arm64`; `requires_python >=3.10`;
- **25.2 e 25.9.2:** o Mac nas duas arquiteturas e só `win_amd64`;
- **2.1.66 a 24.11:** `requires_python >=3.9`.

O `macosx_12_0` do nome diz macOS 12. Os binários lidos dizem macOS 11.0 (`minos_macho.py`): o `_rsbridge.so` do pacote arm64, o `_imaging` do Pillow arm64 e o `python3.14` da PBS. O que vale para o `pip` é o nome; o que vale para o sistema carregar é o binário. Os dois ficam abaixo do macOS 13, que é o mínimo do Anki desde o 26.08 ([parte 1](1-o-python-que-o-anki-traz.md)).

Os 13 pacotes, com o Python 3.14 (`pip download anki==26.11`, todos conferidos pelo sha256 do PyPI):

| Sistema | Compactado | Aberto |
|---|---|---|
| Windows x64 | 11.121.751 bytes | 32.112.911 bytes |
| Windows arm64 | 10.268.919 bytes | — |
| Mac arm64 | 11.146.241 bytes | 31.287.373 bytes |
| Mac x86_64 | 11.570.574 bytes | — |

São eles: PySocks 1.7.1, anki 26.11, certifi 2026.11.20, charset_normalizer 3.5.3, decorator 5.3.2, distro 1.9.0, idna 3.22, markdown 3.11.4, orjson 3.13.0, protobuf 7.37.0, requests 2.34.2, typing_extensions 4.16.0 e urllib3 2.8.0. Com o Python 3.13, os tamanhos mudam menos de 0,1% (Mac arm64: 11.143.727 bytes; Windows x64: 11.116.831 bytes).

**Nenhum binário Windows desses pacotes tem assinatura Authenticode** (`assinatura_pe.py`): são os 5 `.pyd` dos pacotes do `anki` e os 8 `.pyd` do Pillow. O que isso quer dizer está na [parte 4](4-as-tres-alternativas.md).
