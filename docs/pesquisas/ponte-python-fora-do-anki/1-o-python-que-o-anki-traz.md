# 1. O Python que o Anki traz, versão a versão

Parte da pesquisa [Com que Python a Ponte roda fora do Anki, no Mac e no Windows](../ponte-python-fora-do-anki.md). Os caminhos de código são do repositório do Anki, na tag citada. Os instaladores foram baixados do GitHub do Anki, conferidos pelo sha256 e lidos byte a byte, sem rodar nada deles. Os scripts de leitura estão [nesta pasta](./), e o passo a passo, no [apêndice](apendice-os-experimentos.md).

## Resumo

| Anki | Como o Anki é montado | A Ponte acha um Python do Anki para chamar de fora? | Onde |
|---|---|---|---|
| 2.1.50 a 25.02 | PyOxidizer: o Python mora dentro do executável do Anki | **não** | — |
| 25.07 a 25.09.4 | o lançador: o `uv` baixa um Python da python-build-standalone (PBS) e monta um `.venv` | **sim**, o Python que o `uv` baixou | Mac: `~/Library/Application Support/AnkiProgramFiles/.venv/bin/python`; Windows: `%LOCALAPPDATA%\AnkiProgramFiles\.venv\Scripts\pythonw.exe` |
| 26.05 a 26.09.3 | Briefcase: o Python vem dentro do app | **não** | — |
| 26.09.4, 26.09.5 e 26.11 | Briefcase, com um Python de suporte novo no Mac | **Mac: sim, por acidente. Windows: não** | Mac: `Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/bin/python3.13` |
| a próxima (a `main`, não lançada) | Briefcase com `allow_subprocesses = true` | **sim, de propósito, nos dois** (inferência) | Mac: o mesmo; Windows: `python.exe` e `pythonw.exe` na pasta do Anki |

O detalhe de cada linha vem abaixo.

## 2.1.50 a 25.02: PyOxidizer, sem Python à parte

- **Como é montado.** O `qt/bundle/pyoxidizer.bzl` da 25.02:
  - usa o Python 3.9.18 da PBS `20240107` (linhas 106 a 121);
  - guarda a biblioteca padrão na memória (`resources_location = "in-memory"`, linha 141), com `filesystem-relative:lib` de reserva (linha 142, e `module_search_paths = ["$ORIGIN/lib"]`, linha 152);
  - roda `import aqt; aqt.run()` (linha 155).
- **A 2.1.50 já era assim.** O `pyoxidizer.bzl` da 2.1.50 tem o mesmo `in-memory` (linha 121), a mesma reserva (linha 122) e o mesmo `run_command` (linha 138), com um Python 3.9 da PBS.
- **Mac 25.02** (`anki-25.02-mac-apple-qt6.dmg`):
  - `Contents/MacOS/` tem só `anki`, `lib/` e `libankihelper.dylib`;
  - nada se chama `python`; o que tem "python" no nome são módulos compilados (`MacOS/lib/**/*.cpython-39-darwin.so`);
  - o `Info.plist` pede macOS 12 (`LSMinimumSystemVersion`).
- **Windows 25.02** (`anki-25.02-windows-qt6.exe`, NSIS, 1.154 arquivos, 528.108.390 B abertos):
  - os executáveis são `anki.exe`, `lame.exe`, `mpv.exe`, `uninstall.exe`, `lib/PyQt6/Qt6/bin/QtWebEngineProcess.exe` e os do pywin32 (`lib/pythonwin/Pythonwin.exe` e `lib/win32/pythonservice.exe`);
  - tem também `python3.dll` e `python39.dll`;
  - **não tem `python.exe`.**
- **Onde fica no Windows.** Até a 2.1.63, em `$PROGRAMFILES64\Anki`. Da 2.1.64 em diante, em `$LOCALAPPDATA\Programs\Anki` (`qt/bundle/win/anki.template.nsi`, linha 24 na 2.1.63 e 33 na 2.1.64; commit `f4f5844ca`, "Implement non elevated installer", de 2023-05-18).
- As versões com Qt5 existiram até a 24.11 (a 24.11 ainda publicou `anki-24.11-windows-qt5.exe`; a 25.02, só `-qt6`). Elas também são PyOxidizer.

## 25.07 a 25.09.4: o lançador e o `AnkiProgramFiles`

O `qt/launcher/src/main.rs` da tag 25.09.4:

- **A pasta.** A raiz é `ANKI_LAUNCHER_VENV_ROOT` ou, sem ela, `dirs::data_local_dir()/AnkiProgramFiles` (linhas 93 a 98). Os Pythons baixados ficam em `raiz/python` (linha 111), e o ambiente em `raiz/.venv` (linha 125).
- **O executável.** O lançador roda `.venv/Scripts/pythonw.exe` no Windows (ou `python.exe`, com console) e `.venv/bin/python` no Mac e no Linux (linhas 991 a 996). Ele define `ANKI_LAUNCHER` (linha 1004) e `UV_PROJECT` (linha 1008).
- **Quem baixa o Python.** O `uv sync --upgrade --no-config --managed-python --python <versão>`, com `UV_PYTHON_INSTALL_DIR` apontando para `raiz/python` (linhas 313 a 331). A documentação do `uv` diz: "uv instead uses pre-built distributions from the Astral python-build-standalone project."
- **A versão do Python depende da versão do Anki que a pessoa escolhe.** O `.python-version` do Anki 25.09.4 é `3.13.5`. Se a pessoa escolhe no lançador uma versão antiga, do tempo do PyOxidizer, o lançador grava `.python-version` = `3.9` (`apply_version_kind`, linha 776).
- **A assinatura.** A PBS 3.13.5 de `20250712` para Mac Apple (`install_only_stripped`, 15.672.016 B, sha256 igual ao do GitHub) é **ad hoc**: identificador `-`, sem Team ID, flags `0x20002`.
- **O próprio lançador 25.09** (`anki-launcher-25.09-mac.dmg` e `-windows.exe`, conferidos com o `checksums.txt` da versão):
  - Mac: `Anki.app/Contents/MacOS/` tem `launcher`, `uv` e `install_name_tool`. `Resources/` tem `.python-version`, `pyproject.toml`, `versions.py` e `Assets.car`.
  - Windows: `anki.exe`, `anki-console.exe`, `uv.exe`, `uvw.exe`, `uninstall.exe`, `pyproject.toml`, `.python-version`, `versions.py` e `anki.install-manifest`.
  - **Nenhum dos dois traz Python.**
- **O manual do Anki 26.11 confirma** (`docs-site/manual/files.mdx:88-100`): "When you install/update Anki in versions 25.07 to 25.09.4, it downloads support files", em `%LOCALAPPDATA%\AnkiProgramFiles`, `~/Library/Application Support/AnkiProgramFiles` e `~/.local/share/AnkiProgramFiles`.
- **O repo já conhece esse caminho.** `complemento/conserto_do_anki_windows.py:24` trata o `pythonw.exe` do `.venv` como um redirecionador, que roda o CPython de verdade como filho. Os testes usam como exemplos `AnkiProgramFiles/.venv/bin/python` (`complemento/test_item_de_login.py:347`) e `AnkiProgramFiles\python\cpython-3.13.5-windows-x86_64-none\pythonw.exe` (`complemento/test_conserto_arvore_windows.py:16`).
- **Os instaladores no GitHub.** As 25.09.1 a 25.09.4 não têm instaladores lá. As 25.07 e 25.07.1 publicaram `anki-install.exe`, `anki-launcher.tar.zst` e `Anki.dmg`.

## 26.05 em diante: Briefcase

O lançador saiu, e o Anki passou a ser montado pelo Briefcase, que embute o Python no app. O `qt/installer/app/src/anki/app.py` roda `import aqt` e `aqt.run()` (linhas 6 e 8).

### Windows: o embeddable do python.org, sem os `.exe`

| Instalador | Versão do produto | Arquivos | Soma dos tamanhos | `python313.zip` |
|---|---|---|---|---|
| `anki-26.05-win-x64.msi` | 26.5.0 | 4.214 | 617.059.940 B | 3.803.666 B |
| `anki-26.09.5-win-x64.msi` | 26.9.5 | 4.295 | 616.011.905 B | 3.837.054 B |
| `anki-26.11-win-x64.msi` | 26.11.0 | 4.296 | 618.623.524 B | 3.837.054 B |

- **Nenhum dos três tem `python.exe` nem `pythonw.exe`.** O único executável com "python" no nome é o `app_packages\win32\pythonservice.exe` do pywin32 (tabela `File` do `.msi`, lida com `tabelas_msi.py`).
- **O 26.11 é o embeddable do python.org 3.13.17 sem os executáveis.** A raiz tem:
  - `python313.zip` (3.837.054 B, o mesmo tamanho do embeddable 3.13.17) e `python313._pth` com `python313.zip`, `.` e `#import site`;
  - `python313.dll`, `python3.dll`, `vcruntime140.dll`, `vcruntime140_1.dll`, `sqlite3.dll` e os `.pyd` da biblioteca padrão;
  - `anki-console.bat` e `__install__.json`. O `__install__.json` diz `pythonembed-3.13-64` / `3.13.17`, e ainda aponta `"executable": ".\\python.exe"`, que não está lá.
- **Quem assina** (`assinatura_pe.py`):
  - o `Anki.exe` e o `app_packages\anki\_rsbridge.pyd` são assinados pela "Anki Software LLC", numa cadeia "Microsoft ID Verified Code Signing PCA 2021";
  - o `python313.dll` é assinado pela Python Software Foundation, na mesma família de cadeia.
- **Por que não há `.exe`: o molde do Briefcase os apaga.**
  - 26.05, 26.08 e 26.09: o molde `ankitects/briefcase-windows-app-template` (`8c4932ee`, `c8795d27` e `434dce95`) apaga `src/python*.exe` sempre.
  - 26.09.3: o molde `ankitects/briefcase-windows-VisualStudio-template` (`73d27a08`) apaga `{{ vscode_platform }}/Release/python*.exe` sempre.
  - 26.09.4, 26.09.5 e 26.11: o mesmo molde, em `0c95589a`, só apaga quando `allow_subprocesses` é falso (`briefcase.toml` do molde, linhas 42 a 46). Essas versões não ligam o `allow_subprocesses`, e por isso os `.exe` saem.
- **O que o `Anki.exe` faz com o `sys.executable`.** O `Main.cpp` do molde (`0c95589a`):
  - usa `PyConfig_InitIsolatedConfig` (linha 89);
  - lê o módulo a rodar de `BRIEFCASE_MAIN_MODULE` (linhas 112 a 116);
  - se existe `pythonw.exe` na pasta, aponta `sys.executable` e `_base_executable` para ele (linhas 231 a 250); se não existe, registra "Clearing sys.executable" e os deixa vazios.

  Na 26.11, como não há `pythonw.exe`, o `sys.executable` dentro do Anki deve ser `""`. Isso é leitura do código, **não provado**.
- **A instalação é por usuário, por padrão.** O `.msi` tem `ALLUSERS=2`, `MSIINSTALLPERUSER=1` e `OPTION_ALLUSERS=0`.
  - A Microsoft documenta que um pacote assim, instalado por usuário, vai para "the Programs folder of the current user (for example at %LocalAppData%\Programs)".
  - O manual do Anki dá esse caminho: `%LOCALAPPDATA%\Programs\Anki` (`files.mdx:84`).

### Mac: o `Python.framework`, com e sem `bin/`

Caminho: `Anki.app/Contents/Frameworks/Python.framework/Versions/3.13/`.

| Anki | `bin/python3.13` | `Resources/Python.app` | macOS mínimo | `Contents/Frameworks` |
|---|---|---|---|---|
| 26.05 | não | não | 12.0 | 59 MB |
| 26.08 | não | não | 13.0 | 59 MB |
| 26.09 | não | não | 13.0 | 59 MB |
| 26.09.4 | **sim** | **sim** | 13.0 | 63 MB |
| 26.09.5 | **sim** | **sim** | 13.0 | 63 MB |
| 26.11 | **sim** | **sim** | 13.0 | 63 MB |

- **Por que apareceu na 26.09.4: o Python de suporte mudou, e o filtro não pegou.**
  - A 26.09 e a 26.09.3 usam o suporte 15 do Briefcase (`support_revision = "15"`, `qt/installer/app/pyproject.toml:70`). A 26.09.4, a 26.09.5 e a 26.11 usam o suporte 18.
  - O pacote do suporte 15 (`Python-3.13-macOS-support.b15.tar.gz`, 27.142.546 B, sha256 igual ao do GitHub) **não tem** `Versions/3.13/bin/` nem `Resources/Python.app`. O do suporte 18 (`b18`) tem os dois.
  - O molde do Mac da 26.09.4 à 26.11 (`ankitects/briefcase-macOS-app-template`, `57f2b6de`) manda apagar `bin/` e `Python.app` quando `allow_subprocesses` é falso. Mas ele os procura no caminho de antes da instalação: `support/Python.xcframework/**/Python.framework/Versions/3.*/bin` (`briefcase.toml` do molde, linhas 70 a 82).
  - O conserto, `a5a0117` ("Modify cleanup paths to use the installed location", de 2026-11-30), passa a procurar em `Contents/Frameworks`. Então, até ele, nada era apagado, e o `bin/` sobrou.
  - As 26.09.1 a 26.09.3 não foram baixadas. A tabela vale para os instaladores lidos.
- **O que tem lá.** Da 26.09.4 à 26.11:
  - `python3.13` (119.760 B), `python3.13-intel64` (45.728 B) e os atalhos `python3` e `python3-intel64`;
  - o `python3.13` é um lançador pequeno, que chama `Resources/Python.app/Contents/MacOS/Python` por `posix_spawn`.
- **Assinatura (26.11, nas duas arquiteturas)** (`assinatura_macho.py`):
  - o `python3.13` tem o identificador `python3`, e o `Python` do `Python.app`, `org.python.python`;
  - os dois são assinados por "Developer ID Application: Anki Software LLC" (Team `ZL66D3NMZM`), com o runtime endurecido (flags `0x10000`);
  - as permissões incluem `disable-library-validation`, `allow-dyld-environment-variables` e `allow-jit`.
- **Onde estão as bibliotecas.**
  - `Resources/app_packages` (575 MB) tem `anki` e `aqt` 26.11, PyQt6 6.11.0 e PyQt6-Qt6 6.11.2.
  - `Resources/app` só tem o ponto de entrada (`anki/__init__.pyc`, `__main__.pyc` e `app.pyc`).
  - O `site-packages` do framework tem só um `README.txt`.
- **Não provado:** se esse `python3.13`, chamado de fora, roda com `app_packages` no caminho. O [roteiro do Mac](6-nao-provado-e-roteiro-do-windows.md#o-roteiro-do-mac) pergunta isso.

## A próxima versão (a `main`, ainda não lançada)

- **O commit.** `90581f54f`, "feat: Support spawning Python subprocesses" ([PR 5859 do Anki](https://github.com/ankitects/anki/pull/5859)), de 2026-12-14, liga `allow_subprocesses = true` (`qt/installer/app/pyproject.toml:61`).
- **O que a mensagem do commit diz.**
  - Antes: "Python executables are not bundled." e "`sys.executable` is set to the app executable (e.g. `Anki.exe`)".
  - Depois: "Python exectuables [sic] are now distributed on all platforms." e "`sys.executable` is set to the Python executable."
  - O "antes" não bate com o `Main.cpp` de `0c95589a`, que deixa o `sys.executable` vazio. A descrição pode ter sido escrita com um molde mais velho. Qual dos dois vale na 26.11 é **não provado**, e o roteiro do Windows pergunta.
- **No Mac.** A `main` fixa o molde em `f6543877`, de 2026-12-14, e o suporte 19. Esse molde traz dois commits:
  - `a5a0117` corrige o caminho para `Contents/Frameworks`. Com ele, o `bin/` só sai se `allow_subprocesses` for falso, mas o `Python.app` passava a sair sempre;
  - `f654387`, "Fix Python.app being removed with allow_subprocesses=True", põe o `Python.app` sob a mesma condição.

  Então a próxima versão mantém o `bin/` e o `Python.app` de propósito.
- **No Windows.** A `main` fixa o molde em `943d589e` (2026-12-10), pelo commit `0de8dbd3e` ("chore: Update Briefcase to 0.4.8", 2026-12-11). Ele só apaga `python*.exe` se `allow_subprocesses` for falso (`briefcase.toml` linhas 45 a 48). Então a próxima versão deve trazer `python.exe` e `pythonw.exe`, e o `Main.cpp` vai apontar o `sys.executable` para o `pythonw.exe`.
- **Isso é inferência.** A versão não saiu, e o que ela traz só se prova no instalador.

## O que isso quer dizer para a Ponte

- **Não existe um Python do Anki que sirva para todas as versões.** Ele não existe no PyOxidizer (2.1.50 a 25.02). No Windows, não existe no Briefcase até a 26.11. No Mac, não existe da 26.05 à 26.09.3.
- **Onde existe, é de um tipo diferente a cada vez:**
  - um Python da PBS, ad hoc, numa pasta que o lançador controla (25.07 a 25.09.4);
  - um Python que sobrou por acidente, assinado pela Anki (Mac, 26.09.4 a 26.11);
  - um Python que ainda vai sair (a próxima versão).
- **A faixa que a Ponte tem de cobrir.** O complemento pede `min_point_version` 50 (`complemento/manifest.json:5`), e a página do AnkiWeb diz "de 2.1.50 a 26.09" (`docs/ankiweb/LEIA-ME.md:11`). O Python do Anki não cobre essa faixa.
