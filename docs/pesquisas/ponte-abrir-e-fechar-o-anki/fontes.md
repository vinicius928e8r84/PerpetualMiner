# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [Abrir o Anki só para gravar, sem roubar a tela, e fechá-lo depois](../ponte-abrir-e-fechar-o-anki.md).

**Anki**, em https://github.com/ankitects/anki, na tag `26.11` (commit `3bd44804`, de 2026-12-09, a última tag no dia da leitura):

- `qt/aqt/__init__.py` (instância única, `-p`, `-b`, `aqt.dialogs`)
- `qt/aqt/main.py` (`setupProfile`, `loadProfile`, `closeEvent`, `unloadProfile`, `unloadCollection`, sinais, `onAppMsg`, `interactiveState`, sincronização automática, item "Sair")
- `qt/aqt/forms/main.ui` (`actionExit`)
- `qt/aqt/profiles.py`
- `qt/aqt/progress.py`
- `qt/aqt/sync.py`
- `qt/aqt/mediasync.py`
- `qt/aqt/update.py`
- `qt/aqt/addons.py`
- `qt/aqt/addcards.py`
- `qt/aqt/utils.py` (`MessageBox`, `showText`, `tooltip`)
- `qt/pyproject.toml` e `qt/tools/build_installer.py` (o Qt que o instalador fixa)
- `qt/installer/app/pyproject.toml` e `.gitmodules` (Briefcase 0.3.26 e os modelos do instalador)
- `proto/anki/sync.proto`
- `rslib/src/progress.rs` (o título da caixa de progresso em cada etapa da sincronização)
- `rslib/src/sync/collection/meta.rs`, `rslib/src/sync/collection/chunks.rs`, `rslib/src/sync/http_client/mod.rs`, `rslib/src/sync/http_client/io_monitor.rs`
- `rslib/src/notetype/schemachange.rs`, `rslib/src/notetype/mod.rs`
- `rslib/src/storage/sync.rs`
- `rslib/src/error/network.rs`
- `rslib/src/collection/backup.rs`, `rslib/src/config/mod.rs`

Nas outras tags do Anki:

- `24.11` (`87ccd24e`, a versão do Mac do dono no dia): `qt/aqt/__init__.py`, `qt/aqt/main.py`, `qt/aqt/profiles.py`, `qt/aqt/progress.py` e `python/requirements.qt6_mac.txt`
- `25.09.4` (`d52ca66`) e `26.05` (`e64c6b1`): `qt/launcher/` e `qt/aqt/package.py` (`ANKI_LAUNCHER`)
- `26.08.1` (`39e4b0b`) e `26.09.5` (`c2d0ab0`): a falta de `qt/launcher/` e de `ANKI_LAUNCHER`
- o PR [feat: Remove the uv launcher and old packaging code](https://github.com/ankitects/anki/pull/5019), juntado em 2026-06-17 (commit `0d7b3fdd`)
- PyPI: https://pypi.org/project/aqt/ e https://pypi.org/project/anki/ (`aqt==26.11` e `anki==26.11`, os pacotes dos Experimentos, e os extras do `aqt`)

**Traduções do Anki (`pt-BR`):**

- https://github.com/ankitects/anki-core-i18n, commit `63a316b9` (2026-12-09)
- https://github.com/ankitects/anki-desktop-ftl, commit `5f3558da` (2026-12-09)

**O modelo do Briefcase que o Anki 26.11 fixa para o Windows** (submódulo `qt/installer/windows-template`):

- https://github.com/ankitects/briefcase-windows-VisualStudio-template, commit `0c95589a` (2026-10-27): `Main.cpp`, `app.wxs`, `cookiecutter.json`, `briefcase.toml`

**Qt**, em https://github.com/qt/qtbase:

- tag `v6.11.2`:
  - `src/plugins/platforms/cocoa/qcocoaapplicationdelegate.mm`
  - `src/plugins/platforms/cocoa/qcocoawindow.mm`
  - `src/plugins/platforms/windows/qwindowswindow.cpp`
  - `src/plugins/platforms/windows/qwindowscontext.cpp`
  - `src/plugins/platforms/windows/qtwindowsglobal.h`
- tag `v6.6.2`:
  - `src/plugins/platforms/cocoa/qcocoaapplicationdelegate.mm`
  - `src/plugins/platforms/cocoa/qcocoawindow.mm`

**Apple:**

- `man open`, no Mac do dono (macOS 15.6.1)
- https://developer.apple.com/documentation/appkit/nsworkspace/openconfiguration/activates
- https://developer.apple.com/documentation/appkit/nsworkspace/openconfiguration/hides
- https://developer.apple.com/documentation/appkit/nsapplication/activate(ignoringotherapps:)
- https://developer.apple.com/documentation/appkit/nsapplication/activate()
- https://developer.apple.com/documentation/appkit/nsapplicationdelegate/applicationshouldhandlereopen(_:hasvisiblewindows:)

**Microsoft Learn**, em https://github.com/MicrosoftDocs/sdk-api (ramo `docs`, commit `656e9656`):

- `ShowWindow` (`nf-winuser-showwindow.md`)
- `SetForegroundWindow` (`nf-winuser-setforegroundwindow.md`)
- `AllowSetForegroundWindow` (`nf-winuser-allowsetforegroundwindow.md`)
- `STARTUPINFOW` (`ns-processthreadsapi-startupinfow.md`)

**.NET e PowerShell:**

- PowerShell, https://github.com/PowerShell/PowerShell, commit `f5f6a4bc` (2026-12-14): `src/Microsoft.PowerShell.Commands.Management/commands/management/Process.cs`
- .NET, https://github.com/dotnet/runtime, ramo `main` no dia: `src/libraries/System.Diagnostics.Process/src/System/Diagnostics/Process.Windows.cs` e `ProcessUtils.Windows.cs`
- .NET Framework, https://github.com/microsoft/referencesource, ramo `main` (commit `ec9fa9ae`): `System/services/monitoring/system/diagnosticts/Process.cs`

**Python:** https://github.com/python/cpython, ramo `main` no dia: `Doc/library/subprocess.rst` (`STARTUPINFO`, `STARTF_USESHOWWINDOW`).

**Este repo**, em `main` no commit `210573a0`:

- `complemento/`:
  - `abridor.py`, `conserto_do_anki.py`, `conserto_do_anki_windows.py`, `do_computador.py`, `item_de_login.py`, `pasta_de_dados.py`
  - `no_anki.py`, `servidor.py`, `rotas_do_perfil.py`, `envio.py`, `esperas.py`, `baralhos.py`, `cartoes_do_anki.py`
- `lib/abrir-o-anki.js`, `lib/voz/catalogo-anki.js` e `painel/painel-envio-parado.js`
- os ADRs:
  - `docs/adr/0016-o-perfil-do-anki-e-guardado-pela-conexao.md`
  - `docs/adr/0018-ankiweb-com-atualizacao-automatica-ligada.md`
  - `docs/adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md`
  - `docs/adr/0052-the-opener-knows-three-things-and-is-registered-where-it-was-seen-to-work.md`
  - `docs/adr/0057-the-shortcut-file-of-the-login-item-is-written-byte-by-byte.md`
- `.agents/skills/verify-perpetualminer/scripts/anki-de-teste.py` e `no-mac.sh`
- `git show 2f3cadc0^:bridge/anki_session.py`
- `docs/pesquisas/ponte-ler-a-colecao.md`, no ramo `research/ponte-1122` (commit `1003841a`)
