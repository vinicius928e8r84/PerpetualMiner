# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md).

Quando o endereço redireciona, vale o endereço final, que é o que está aqui. Os arquivos baixados e os sha256 estão no [apêndice](apendice-os-experimentos.md#experimento-1-os-downloads-conferem).

## O repo

`origin/main`, commit `210573a0` (2026-12-15).

- `complemento/manifest.json:5`: `min_point_version` 50.
- `docs/ankiweb/LEIA-ME.md:11`: "de 2.1.50 a 26.09; Tested Up To: 26.09".
- `complemento/item_de_login.py`: o rótulo e o atalho (linhas 8 e 9), `aplicativo_do_anki_no_mac` (72 a 76), `programa_do_anki_no_windows` (84).
- `complemento/conserto_do_anki_windows.py:24`, `complemento/abridor.py`, `complemento/do_computador.py`, `complemento/imagem_qt.py`, `complemento/previa_do_cartao.py`, `complemento/cartoes_do_anki.py`, `engine/image_utils.py:98`.
- Os testes `test_item_de_login.py`, `test_conserto_arvore_windows.py` e `test_abridor.py`, que usam o `AnkiProgramFiles` como exemplo.
- `docs/adr/0050-the-engine-runs-inside-anki-on-the-standard-library-only.md`: prevê o Pillow fora do Anki. Nenhum ADR trata de rodar Python fora do Anki.

## O Anki

O repositório [ankitects/anki](https://github.com/ankitects/anki), nas tags e commits abaixo.

| Tag | Commit | Data |
|---|---|---|
| 2.1.50 | `26d40c3a` | 2022-04-06 |
| 2.1.64 | `581f82c5` | 2023-05-22 |
| 25.02 | `038d85b1` | 2025-02-11 |
| 25.07 | `2594dcb2` | 2025-07-04 |
| 25.09 | `539054c3` | 2025-09-06 |
| 25.09.4 | `d52ca669` | 2026-05-08 |
| 26.05 | `e64c6b1a` | 2026-06-15 |
| 26.08 | `666c2c64` | 2026-08-01 |
| 26.09 | `e62e7739` | 2026-09-14 |
| 26.09.4 | `c06370ff` | 2026-11-03 |
| 26.09.5 | `c2d0ab09` | 2026-12-01 |
| 26.11 | `3bd44804` | 2026-12-09 |
| `main` | `90581f54f` | 2026-12-14 |

Outros commits: `f4f5844ca` (2023-05-18, instalador sem administrador), `0de8dbd3e` (2026-12-11, Briefcase 0.4.8).

- **As releases**: a lista de [releases do Anki](https://github.com/ankitects/anki/releases) (os nomes, datas e `digest` de cada arquivo vieram de `gh api repos/ankitects/anki/releases`), em especial a [26.11](https://github.com/ankitects/anki/releases/tag/26.11) (publicada em 2026-12-09), a 26.09.5, a 26.09.4, a 26.09, a 26.08, a 26.05, a 25.02 (com o `checksums.txt` dela) e a 25.09 do lançador (com o `anki-launcher-25.09-checksums.txt`).
- **PyOxidizer:** `qt/bundle/pyoxidizer.bzl` nas tags 25.02 (linhas 106 a 121, 141, 142, 152 e 155) e 2.1.50 (121, 122 e 138); `qt/bundle/win/anki.template.nsi` nas tags 2.1.63, 2.1.64 e 25.02 (`Section "Uninstall"` na linha 239 e `RMDir "$INSTDIR"` na 256).
- **O lançador:** `qt/launcher/src/main.rs` e `qt/launcher/win/anki.template.nsi` na tag 25.09.4 (linhas citadas na [parte 1](1-o-python-que-o-anki-traz.md) e na [parte 2](2-o-caminho-depois-de-atualizar-o-anki.md)).
- **Briefcase:** `qt/installer/app/pyproject.toml` (linhas 61 e 70) e `qt/installer/app/src/anki/app.py` (linhas 6 e 8) nas tags 26.05 a 26.11 e na `main`.
- **O 26.11:** `qt/aqt/package.py:17-42`, `qt/aqt/__init__.py:82`, `rslib/src/updates.rs:26-36`, `rslib/src/storage/sqlite.rs:62,64`, `pylib/anki/utils.py:27-32`.
- **A documentação do 26.11:** `docs-site/manual/files.mdx` (84 a 100, 241), `docs-site/manual/misc.mdx` (27 a 47, o Debug Console), `docs-site/addons/debugging.mdx`, `docs-site/addons/sharing.mdx` (sem limite de tamanho) e `docs-site/addons/python-modules.mdx` (módulos em C: um por plataforma).
- **O commit `90581f54f`** ([PR 5859](https://github.com/ankitects/anki/pull/5859), "feat: Support spawning Python subprocesses").
- **O problema do Controle Inteligente:** [issue 5831 do Anki](https://github.com/ankitects/anki/issues/5831) e o PR 5854, que assina cerca de 100 arquivos a mais (lançado no 26.11).
- **Os instaladores:** os `.dmg`, `.msi` e `.exe` listados no [apêndice](apendice-os-experimentos.md#experimento-1-os-downloads-conferem), abertos com `7zz` e `pymsi`, sem rodar nada.

## Os moldes e o suporte do Briefcase

- [ankitects/briefcase-windows-app-template](https://github.com/ankitects/briefcase-windows-app-template): `8c4932ee` (26.05), `c8795d27` (26.08), `434dce95` (26.09).
- [ankitects/briefcase-windows-VisualStudio-template](https://github.com/ankitects/briefcase-windows-VisualStudio-template): `73d27a08` (26.09.3), `0c95589a` (26.09.4 a 26.11), `943d589e` (`main`). `briefcase.toml` (linhas 42 a 48) e `Main.cpp` (linhas 89, 112 a 116 e 231 a 250).
- [ankitects/briefcase-macOS-app-template](https://github.com/ankitects/briefcase-macOS-app-template): `8ef2200f` (26.05), `72e5ef05` (26.08), `f1d2a7b0` (26.09 e 26.09.3), `57f2b6de` (26.09.4 a 26.11), `f6543877` (`main`). `briefcase.toml` (linhas 70 a 82) e os commits `a5a0117` (2026-11-30) e `f654387`.
- **O suporte do Python do Briefcase:** os pacotes `Python-3.13-macOS-support.b15` (27.142.546 bytes) e `.b18` (2026-10-26), do projeto BeeWare, lidos abertos.

## O Python

- **O ciclo de vida:** [Status of Python versions](https://devguide.python.org/versions/): as fases `bugfix` e `security`, e as datas de cada ramo.
- **O 3.13 sem binários:** [PEP 719](https://peps.python.org/pep-0719/).
- **O 3.14.11:** a [página da versão](https://www.python.org/downloads/release/python-31411/) (tamanhos e sha256 de cada arquivo) e o [embutível `python-3.14.11-embed-amd64.zip`](https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip).
- **O 3.13.17:** a [página da versão](https://www.python.org/downloads/release/python-31317/), o embutível `python-3.13.17-embed-amd64.zip` e o [`python-3.13.17-macos11.pkg`](https://www.python.org/ftp/python/3.13.17/python-3.13.17-macos11.pkg).
- **A documentação do Python no Windows:** [Using Python on Windows](https://docs.python.org/3/using/windows.html), nas versões 3.13.18 e 3.14.11: o embutível, `ucrtbase.dll`, "vendoring", o `._pth`, o nome do aplicativo.
- **A documentação do Python no Mac:** [Using Python on macOS](https://docs.python.org/3/using/mac.html): o `/usr/bin/python3` da Apple, o pacote que pede administrador, a assinatura da PSF.
- **O Python no Windows pela Microsoft:** [Python on Windows for beginners](https://learn.microsoft.com/en-us/windows/dev-environment/python) (a Microsoft Store).
- **A python-build-standalone:** a [release `20261211`](https://github.com/astral-sh/python-build-standalone/releases) (os `digest` de cada arquivo, lidos por `gh api`, uma tag de cada vez) e a [página de versões do uv](https://docs.astral.sh/uv/concepts/python-versions/) ("pre-built distributions from the Astral python-build-standalone project").
- **O SQLite:** a [cronologia de versões](https://www.sqlite.org/changes.html) e a fonte [sqlite-amalgamation-3500400.zip](https://www.sqlite.org/2025/sqlite-amalgamation-3500400.zip).

## O PyPI

- **O Pillow:** [JSON do Pillow 13.0.0](https://pypi.org/pypi/pillow/13.0.0/json) (83 arquivos, `requires_python >=3.11`).
- **O `anki`:** o JSON de cada versão (`https://pypi.org/pypi/anki/<versão>/json`), em especial a 26.11 (`requires_python >=3.10`).
- **As dependências do `anki` 26.11 e as rodas por sistema:** os JSON do `protobuf` 7.37.0, `charset_normalizer` 3.5.3, `orjson` 3.13.0, `requests`, `urllib3`, `certifi`, `idna`, `markdown`, `typing_extensions`, `distro`, `PySocks` e `decorator`, e as rodas baixadas com `pip download` (nomes, tamanhos e sha256 no [apêndice](apendice-os-experimentos.md)).

## O PyInstaller

[PyInstaller 6.22.3](https://pyinstaller.org/en/stable/), nas páginas [index](https://pyinstaller.org/en/stable/index.html), [feature-notes](https://pyinstaller.org/en/stable/feature-notes.html), [bootloader-building](https://pyinstaller.org/en/stable/bootloader-building.html), [operating-mode](https://pyinstaller.org/en/stable/operating-mode.html), [usage](https://pyinstaller.org/en/stable/usage.html) e [when-things-go-wrong](https://pyinstaller.org/en/stable/when-things-go-wrong.html).

## Apple

- [Gatekeeper and runtime protection in macOS](https://support.apple.com/guide/security/gatekeeper-and-runtime-protection-sec5599b66df/web) (2024-12-19).
- [macOS Big Sur 11.0.1 Universal Apps Release Notes](https://developer.apple.com/documentation/macos-release-notes/macos-big-sur-11_0_1-universal-apps-release-notes): a assinatura obrigatória, e a ad hoc basta.
- [LSFileQuarantineEnabled](https://developer.apple.com/documentation/bundleresources/information-property-list/lsfilequarantineenabled).

## Microsoft: o instalador e o Windows

- [FilesInUse dialog](https://learn.microsoft.com/en-us/windows/win32/msi/filesinuse-dialog).
- [Using Windows Installer with Restart Manager](https://learn.microsoft.com/en-us/windows/win32/msi/using-windows-installer-with-restart-manager).
- [RemoveExistingProducts action](https://learn.microsoft.com/en-us/windows/win32/msi/removeexistingproducts-action).
- [MSIINSTALLPERUSER](https://learn.microsoft.com/en-us/windows/win32/msi/msiinstallperuser).
- [Single Package Authoring](https://learn.microsoft.com/en-us/windows/win32/msi/single-package-authoring).
- [Microsoft Defender SmartScreen](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/).

## Chrome

- [Prepare your extension](https://developer.chrome.com/docs/webstore/prepare) e [Publish in the Chrome Web Store](https://developer.chrome.com/docs/webstore/publish): "The maximum supported file size for an extension package is 2GB."

## Os outros tickets e pesquisas

Cada um foi lido no branch em que fechou. Os resultados em que esta pesquisa se apoia:

- [Pesquisa: o que o Mac e o Windows mostram a um programa que sobe sozinho, e o que custa não mostrar](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1121), no branch `research/ponte-1121`: [o texto principal](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema.md), as partes [1](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/1-mac-o-item-de-login-e-o-nome.md), [2](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/2-mac-gatekeeper-quarentena-e-notarizacao.md), [5](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/5-windows-smartscreen-sac-e-defender.md) e [6](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1121/docs/pesquisas/ponte-avisos-do-sistema/6-assinaturas-e-precos.md) (as regras do nome no painel, o Controle Inteligente de Aplicativos, a quarentena e os preços, em reais pelo PTAX de 2026-12-14).
- [Pesquisa: rota a rota, o que a Conexão com o Anki faz hoje que precisa do Anki aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1119), no branch `research/ponte-1119`: [a parte 3](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1119/docs/pesquisas/ponte-o-que-precisa-do-anki/3-a-biblioteca-anki-e-a-previa.md) e o [`colacao_unicase.py`](https://github.com/vinicius928e8r84/PerpetualMiner/blob/research/ponte-1119/docs/pesquisas/ponte-o-que-precisa-do-anki/colacao_unicase.py).
- [Pesquisa: como a Ponte se atualiza sozinha sem o Anki abrir](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1124), no branch `research/ponte-1124`: a recomendação "por padrão, a Ponte não baixa nada da internet", as quatro vias e uma pasta por versão com um ponteiro.
- [Pesquisa: ler a coleção do Anki com o Anki fechado, e saber se ele está aberto](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1122): a regra de abrir só leitura e o esquema 18.
- [Grilling: o nome da Ponte e o lugar dela no glossário](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1131).
- [Tarefa: prova real de uma Ponte mínima no Mac do dono](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1132) e [Tarefa: prova real de uma Ponte mínima no PC Windows do dono (o chief roda)](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1133).
- O [mapa](https://github.com/vinicius928e8r84/PerpetualMiner/issues/1118) desta pesquisa.
