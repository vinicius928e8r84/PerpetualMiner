# Apêndice: os experimentos

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). As fontes estão em [fontes.md](fontes.md), todas lidas em 2026-12-15.

Todos rodaram na VPS Linux x86_64 (Ubuntu 24.04, Python do sistema 3.12.3), em 2026-12-15, numa pasta temporária fora do repo (`/tmp/pesq1120`). Nenhum usou o Mac, o PC com Windows, o Anki do dono ou os dados do dono. As coleções eram de rascunho ou sintéticas.

Os arquivos baixados foram tratados como não confiáveis. Cada um foi para uma pasta própria e nova, e os scripts ficaram noutra pasta. Todo Python que os leu ou rodou foi chamado com `-I`.

**Nenhum binário do Anki foi executado.** Os instaladores do Anki só foram abertos e lidos. Só rodaram os Pythons do python.org e da python-build-standalone (PBS), as rodas do PyPI e o que foi montado aqui.

## As ferramentas

- **`7zz`** (7-Zip para Linux), para abrir os `.dmg` do Mac e o `.exe` do Anki 25.02.
- **`pymsi`** (pacote `python-msi` 0.0.0rc0, num `venv` só dele), para ler as tabelas dos `.msi` e extrair os arquivos com os nomes da tabela `File`.
- **PowerShell 7.7.1 para Linux**, para testar o roteiro do Windows.
- **Os scripts de leitura desta pasta.** Todos só leem bytes, sem executar nada do arquivo lido:

  | Script | O que lê |
  |---|---|
  | [`assinatura_pe.py`](assinatura_pe.py) | quem assinou (Authenticode) um `.exe`, `.dll` ou `.pyd` |
  | [`seccoes_pe.py`](seccoes_pe.py) | o sha256 das seções de um arquivo do Windows, sem a assinatura do fim |
  | [`assinatura_macho.py`](assinatura_macho.py) | a assinatura de um binário do Mac: Team ID, identificador, flags, direitos (*entitlements*) e certificados |
  | [`dylibs_macho.py`](dylibs_macho.py) | as bibliotecas que um binário do Mac carrega, os `rpath` e o macOS mínimo |
  | [`minos_macho.py`](minos_macho.py) | o macOS mínimo e o SDK de cada arquitetura |
  | [`tabelas_msi.py`](tabelas_msi.py) | as tabelas `Property`, `Directory`, `File` e `Registry` de um `.msi` |
  | [`acoes_msi.py`](acoes_msi.py) | as tabelas `RemoveFile`, `CustomAction` e `RemoveRegistry` de um `.msi` |
  | [`upgrade_msi.py`](upgrade_msi.py) | a tabela `Upgrade`, o `ProductCode` e a ordem das ações de instalação |

- **Os scripts de montagem desta pasta:**
  - [`aparar_pbs.py`](aparar_pbs.py) tira de uma **cópia** da PBS o que a Ponte não usa;
  - [`medir_pacote.py`](medir_pacote.py) soma os arquivos de várias pastas e mede o `.zip` (deflate 9) delas, em memória.

## Experimento 1: os downloads conferem

Cada arquivo foi conferido pelo sha256 contra o que a origem publica. Do Anki, o `digest` de cada arquivo da release no GitHub (`gh api repos/ankitects/anki/releases/tags/<tag>`); do 25.02, que não tem `digest`, o `checksums.txt` assinado da release.

| Arquivo | sha256 | Conferido com |
|---|---|---|
| `anki-26.11-mac-apple.dmg` | `961b2079…6cdda0` | GitHub |
| `anki-26.11-win-x64.msi` | `198418d3…5f08d8` | GitHub |
| `anki-26.09.5-mac-apple.dmg` | `c3212260…1dbe48` | GitHub |
| `anki-26.09.5-win-x64.msi` | `488019b6…cf8a3a` | GitHub |
| `anki-26.09.4-mac-apple.dmg` | `527b968b…816684` | GitHub |
| `anki-26.09-mac-apple.dmg` | `e0ce1625…f5f5` | GitHub |
| `anki-26.08-mac-apple.dmg` | `1b1b4fc2…42becc` | GitHub |
| `anki-26.05-mac-apple.dmg` | `7393597f…58d127` | GitHub |
| `anki-26.05-win-x64.msi` | `2047f71d…16c5e0` | GitHub |
| `anki-25.02-mac-apple-qt6.dmg` | `e0deae91…dcac9` | `checksums.txt` da release |
| `anki-25.02-windows-qt6.exe` | `16e3076d…ac57c8` | `checksums.txt` da release |
| `anki-launcher-25.09-mac.dmg` | `a20952ad…439e77` | `anki-launcher-25.09-checksums.txt` |
| `anki-launcher-25.09-windows.exe` | `398f690a…b7c69e` | `anki-launcher-25.09-checksums.txt` |
| `python-3.14.11-embed-amd64.zip` | `52b9775f…ec5964` | página do 3.14.11 no python.org |
| `python-3.13.17-embed-amd64.zip` | `9e35319b…486ddb38` | página do 3.13.17 no python.org |
| `python-3.13.17-macos11.pkg` | `3053592a…17c07e3` | página do 3.13.17 no python.org |
| PBS 3.14.11 (20261211), Mac arm64 | `fc033ff8…954c47` | `digest` da release da PBS |
| PBS 3.14.11 (20261211), Linux x86_64 | `aaa35bdf…07aaa` | `digest` da release da PBS |
| `sqlite-amalgamation-3500400.zip` | `1d3049dd…356b032` | [sqlite.org](https://www.sqlite.org/2025/sqlite-amalgamation-3500400.zip) |
| `pillow-13.0.0-cp314-cp314-win_amd64.whl` | `f7cbb7a6…147a7a` | JSON do PyPI |
| `pillow-13.0.0-cp314-cp314-macosx_11_0_arm64.whl` | `d9b0a2be…3271d` | JSON do PyPI |

As rodas do `anki==26.11` vieram de `pip download`, para cada sistema e para o Python 3.14 (e para o 3.13 e o 3.15, para comparar). Cada uma foi conferida pelo sha256 que o PyPI publica. Os 13 nomes e tamanhos estão na [parte 3](3-a-biblioteca-anki-fora-do-anki.md#o-pacote-anki-por-sistema-e-por-python).

## Experimento 2: o que vem dentro de cada Anki

Cada `.dmg` foi aberto com `7zz x`, e cada `.msi` foi extraído com o `pymsi`. Os achados estão nas [partes 1](1-o-python-que-o-anki-traz.md) e [2](2-o-caminho-depois-de-atualizar-o-anki.md). Uma amostra, no 26.11:

```console
$ ls "Anki 26.11/Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/bin"
python3
python3-intel64
python3.13
python3.13-intel64
$ python3 -I minos_macho.py ".../Versions/3.13/bin/python3.13" pbsmac314/python/bin/python3.14
.../Versions/3.13/bin/python3.13 [x86_64]: macOS mínimo 10.13, SDK 26.5
.../Versions/3.13/bin/python3.13 [arm64]: macOS mínimo 11.0, SDK 26.5
pbsmac314/python/bin/python3.14 [arm64]: macOS mínimo 11.0, SDK 15.0
$ python3 -I assinatura_macho.py ".../Versions/3.13/bin/python3.13" pbsmac314/python/bin/python3.14
.../python3.13 [arm64]: ident=python3 team=ZL66D3NMZM flags=0x10000 entitlements=[... 'com.apple.security.cs.disable-library-validation', ...] certs=... | subject=UID = ZL66D3NMZM, CN = Developer ID Application: Anki Software LLC (ZL66D3NMZM), ...
pbsmac314/python/bin/python3.14 [fino]: ident=- team=None flags=0x20002 entitlements=None certs=ad hoc (sem CMS)
```

```console
$ ls ProgramFiles64Folder/Anki | grep -i -E '^python|\._pth$|\.exe$'
Anki.exe
python.cat
python3.dll
python313._pth
python313.dll
python313.zip
$ python3 -I assinatura_pe.py Anki/Anki.exe Anki/python313.dll Anki/app_packages/anki/_rsbridge.pyd desemp314-win_amd64/anki/_rsbridge.pyd
Anki/Anki.exe: ... | subject=..., O = Anki Software LLC, CN = Anki Software LLC | ...
Anki/python313.dll: ... | subject=..., O = Python Software Foundation, CN = Python Software Foundation | ...
Anki/app_packages/anki/_rsbridge.pyd: ... | subject=..., O = Anki Software LLC, CN = Anki Software LLC | ...
desemp314-win_amd64/anki/_rsbridge.pyd: sem assinatura Authenticode embutida
$ <python do venv msi> -I upgrade_msi.py anki-26.11-win-x64.msi
Upgrade {'UpgradeCode': '{F8DAE92C-75C4-5C37-9337-CE5208C5F179}', 'VersionMin': None, 'VersionMax': '26.11.0', ..., 'Attributes': 513, ..., 'ActionProperty': 'WIX_UPGRADE_DETECTED'}
Upgrade {'UpgradeCode': '{F8DAE92C-75C4-5C37-9337-CE5208C5F179}', 'VersionMin': '26.11.0', 'VersionMax': None, ..., 'Attributes': 2, ..., 'ActionProperty': 'WIX_DOWNGRADE_DETECTED'}
ProductCode {0ECBD30F-8742-49FB-B29C-7C437FD4472F} ProductVersion 26.11.0
seq 52 FindRelatedProducts None
seq 1400 InstallValidate None
seq 1499 uninstallOldAnki OLD_ANKI_INSTALL_DIR AND NOT Installed AND NOT REMOVE
seq 1500 InstallInitialize None
seq 1501 RemoveExistingProducts None
seq 3500 RemoveFiles None
seq 4000 InstallFiles None
seq 6600 InstallFinalize None
```

As linhas de certificado foram encurtadas com `...`. As saídas inteiras saem de novo com os mesmos comandos.

## Experimento 3: a prévia num Python portátil

A pasta `pacotes314` é só as 13 rodas do Linux abertas com `unzip`, sem `pip install`. O [`previa_portatil.py`](previa_portatil.py) recebe essa pasta, cria uma coleção de rascunho numa pasta temporária e desenha um Cartão efêmero.

```console
$ pbslinux314/python/bin/python3.14 -I -S previa_portatil.py pacotes314
python 3.14.11 em /tmp/pesq1120/dl/pbslinux314/x/python/bin/python3.14
anki 26.11 | sqlite 3.55.0 | site carregado: False | Qt carregado: False
frente: <div class=f>uma frase inventada</div>
verso: <div class=f>uma frase inventada</div><hr id=answer>an invented sentence
tempos (s): importar 3.84, abrir a coleção de rascunho 0.29, desenhar 0.070
(saída 0)
```

**Com o executável renomeado.** Uma cópia da PBS com o `python3.14` renomeado para `Ponte`:

```console
$ pbs-renomeado/python/bin/Ponte -I -S -c 'import sys; print(sys.executable, sys.prefix, sys.version.split()[0])'
/tmp/pesq1120/exp/pbs-renomeado/python/bin/Ponte /tmp/pesq1120/exp/pbs-renomeado/python 3.14.11
$ pbs-renomeado/python/bin/Ponte -I -S previa_portatil.py pacotes314
python 3.14.11 em /tmp/pesq1120/exp/pbs-renomeado/python/bin/Ponte
anki 26.11 | sqlite 3.55.0 | site carregado: False | Qt carregado: False
...
tempos (s): importar 0.78, abrir a coleção de rascunho 0.19, desenhar 0.013
(saída 0)
```

**Num `venv` comum, para comparar.** O [`previa_sem_anki.py`](previa_sem_anki.py) faz a mesma prévia num `venv` com `pip install anki==26.11`, e mede também a memória:

```console
$ so-anki-314/bin/python -I previa_sem_anki.py
python 3.14.10 anki 26.11 Qt carregado: False
frente: <div class=f>uma frase inventada</div>
verso: <div class=f>uma frase inventada</div><hr id=answer>a invented sentence
css: .f { font-size: 30px; }
tempos (s): importar 2.34, abrir a coleção de rascunho 0.23, desenhar 0.017
memória máxima (MB): 57
(saída 0)
```

O "a invented sentence" é um erro de digitação do texto inventado no script, não da biblioteca.

**As três rodadas da tabela da [parte 3](3-a-biblioteca-anki-fora-do-anki.md#sem-venv-uma-pasta-e--i--s)** saíram de um laço de três chamadas seguidas de cada comando:

| Linha da tabela | Comando |
|---|---|
| `venv` 3.13 | `so-anki/bin/python -I previa_sem_anki.py` (Python 3.13.18) |
| `venv` 3.14.10 | `so-anki-314/bin/python -I previa_sem_anki.py` |
| PBS 3.14.11, pasta solta | `pbslinux314/.../python3.14 -I -S previa_portatil.py pacotes314` |
| PyInstaller | `pyi-build/dist/previa/previa` |
| mínimo de nativos | `pbslinux314/.../python3.14 -I -S modulos_nativos.py pacotes314-nativo-minimo` |

As saídas mostradas neste apêndice são de outras rodadas, uma de cada comando. O tempo de importar variou muito na VPS: de 0,23 s a 4,73 s nas medidas desta pesquisa. Abrir a coleção de rascunho e desenhar ficaram sempre abaixo de 1 s.

## Experimento 4: a biblioteca trava a coleção

O [`trava_da_biblioteca.py`](trava_da_biblioteca.py) cria uma coleção sintética, a abre num processo filho e tenta abri-la de novo no pai:

```console
$ so-anki-314/bin/python -I trava_da_biblioteca.py
filho abriu
o segundo processo falhou: DBError Anki already open, or media currently syncing.
depois que o filho fechou, abriu normalmente
(saída 0)
```

## Experimento 5: os módulos nativos

O [`modulos_nativos.py`](modulos_nativos.py) roda a prévia e lista os módulos carregados de arquivos `.so` ou `.pyd` da pasta de pacotes.

A pasta `pacotes314-nativo-minimo` troca o protobuf e o charset_normalizer pelas rodas em Python puro (`protobuf-7.37.0-py3-none-any.whl`, 181.459 bytes; `charset_normalizer-3.5.3-py3-none-any.whl`, 68.878 bytes) e não tem o `orjson`.

```console
$ pbslinux314/.../python3.14 -I -S modulos_nativos.py pacotes314
...
tempos (s): importar 1.70, abrir a coleção de rascunho 0.10, desenhar 0.002
protobuf: upb
orjson presente: True
módulos nativos da pasta de pacotes: anki._rsbridge, charset_normalizer.cd, charset_normalizer.md, google._upb._message, orjson.orjson, requests.packages.chardet.cd, requests.packages.chardet.md, requests.packages.charset_normalizer.cd, requests.packages.charset_normalizer.md
(saída 0)

$ pbslinux314/.../python3.14 -I -S modulos_nativos.py pacotes314-nativo-minimo
orjson is missing; DB operations will be slower
...
verso: <div class=f>uma frase inventada</div><hr id=answer>an invented sentence
tempos (s): importar 3.57, abrir a coleção de rascunho 0.84, desenhar 0.034
protobuf: python
orjson presente: False
módulos nativos da pasta de pacotes: anki._rsbridge
(saída 0)
```

**As assinaturas no Windows** (`assinatura_pe.py`, nas rodas abertas):

- os 13 `.pyd` das rodas do Windows (5 do `anki` e suas dependências, 8 do Pillow): **nenhum** tem assinatura Authenticode;
- os 33 arquivos PE do embutível 3.14.11: 31 assinados pela Python Software Foundation, incluindo o `python.exe`, o `pythonw.exe`, o `python314.dll`, o `python3.dll` e o `sqlite3.dll`; o `vcruntime140.dll` e o `vcruntime140_1.dll`, pela Microsoft. Nenhum sem assinatura.

## Experimento 6: a imagem, pelo Pillow e pelo Qt

O [`imagem_portatil.py`](imagem_portatil.py) gera um PNG com transparência e o converte em JPEG com o Pillow. A pasta `pacotes314-pillow` é a `pacotes314` mais a roda do Pillow aberta.

```console
$ pbslinux314/.../python3.14 -I -S imagem_portatil.py pacotes314-pillow
python 3.14.11 | Pillow 13.0.0 | site carregado: False
PNG -> JPEG: 678 bytes, começa com ffd8ff
Qt carregado: False | importar: 0.58 s
(saída 0)
```

O [`qt_sem_anki.py`](qt_sem_anki.py) faz o mesmo com o `aqt.qt`, sem `QApplication`. Rodou com `QT_QPA_PLATFORM=offscreen`, num `venv` com o `aqt` 26.11 e o PyQt6 (já apagado): Qt 6.12.0, PyQt 6.12.1, JPEG de 677 bytes, importar em 3,41 s, memória máxima de 113 MB. Também carregou o QtWebEngine. A pasta do PyQt6 somou 554.237.308 bytes.

## Experimento 7: o SQLite e a colação `unicase`

O [`colecao_com_nota.py`](colecao_com_nota.py) criou uma coleção sintética com uma nota do tipo Básico (139.264 bytes). Nela rodou o `colacao_unicase.py` da [Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1119) (o [script fica na pasta dela](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1119/docs/pesquisas/ponte-o-que-precisa-do-anki/colacao_unicase.py)), com três SQLites:

- **3.45.1:** o do Python do sistema;
- **3.50.4:** o mesmo do python.org e do Anki 26.11. Foi compilado aqui da fonte oficial com o `gcc`, como biblioteca compartilhada, ligando `FTS5`, `FTS4`, `RTREE`, `MATH_FUNCTIONS`, `COLUMN_METADATA`, `DBSTAT_VTAB` e `STAT4`, e carregado pelo Python do sistema com `LD_LIBRARY_PATH`;
- **3.55.0:** o da PBS 3.14.11.

```console
$ python3 -I colecao_com_nota.py ... (pela PBS) pacotes314 colecao-sintetica/collection.anki2
coleção criada: .../colecao-sintetica/collection.anki2 139264 bytes

$ env LD_LIBRARY_PATH=sqlite3504-lib python3 -I colacao_unicase.py colecao-sintetica/collection.anki2
Python 3.12.3 | SQLite 3.50.4
  sem colação | ok   select id, name from decks (2 linhas)
  sem colação | ok   select ntid, ord, name from fields (16 linhas)
  sem colação | ok   select name, config from templates where ntid = ? order by o (1 linhas)
  sem colação | erro select id from decks where name = ? -> no such collation sequence: unicase
  sem colação | erro select name from notetypes order by name -> no such collation sequence: unicase
  sem colação | ok   select c.nid, c.type, c.ivl, n.mid, n.flds from cards c join (1 linhas)
  com colação | ok   (as seis)

$ pbslinux314/.../python3.14 -I colacao_unicase.py colecao-sintetica/collection.anki2
Python 3.14.11 | SQLite 3.55.0
  sem colação | ok   select id, name from decks (2 linhas)
  sem colação | erro select ntid, ord, name from fields -> no query solution
  sem colação | erro select name, config from templates where ntid = ? order by o -> no such collation sequence: unicase
  sem colação | erro select id from decks where name = ? -> no such collation sequence: unicase
  sem colação | erro select name from notetypes order by name -> no such collation sequence: unicase
  sem colação | ok   select c.nid, c.type, c.ivl, n.mid, n.flds from cards c join (1 linhas)
  com colação | ok   (as seis)
```

O 3.45.1 deu o mesmo que o 3.50.4. A linha "com colação" resume as seis consultas, que passaram nas três versões.

Os experimentos 8 a 11 (o PyInstaller, o tamanho da Ponte montada, o `_rsbridge.pyd` e os roteiros) estão na [continuação do apêndice](apendice-os-experimentos-2.md).
