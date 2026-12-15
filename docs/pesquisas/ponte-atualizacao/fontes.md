# Fontes (todas lidas em 2026-12-15)

Parte da pesquisa [Como a Ponte se atualiza sozinha sem o Anki abrir](../ponte-atualizacao.md).

**O repo** (`origin/main`, commit `210573a0`):

- **`complemento/`:**
  - `atualizacao.py`, `atualizacao_do_anki.py`, `configuracao.py`, `empacotar.py`, `versao_no_merge.py`;
  - `servidor.py`, `item_de_login.py`, `motor_do_envio.py`, `__init__.py`, `gravacao_de_json.py`.
- **A extensão e o Painel:**
  - `lib/pedido-ao-anki.js`;
  - `painel/painel-conexao-versao-estado.js`, `painel/painel-ia.js`, `painel/painel-conexao-passos-pecas.js`.
- **Os fluxos:** `.github/workflows/publicar-no-ankiweb.yml`, `.github/workflows/publicar-na-loja.yml`.
- **As ADRs:**
  - [0011](../../adr/0011-pareamento-com-codigo-no-anki-e-hmac.md), [0017](../../adr/0017-o-que-vai-para-a-loja-sai-de-um-commit-verde.md), [0018](../../adr/0018-ankiweb-com-atualizacao-automatica-ligada.md);
  - [0019](../../adr/0019-o-conserto-do-anki-fecha-so-os-donos-da-porta.md), [0050](../../adr/0050-the-engine-runs-inside-anki-on-the-standard-library-only.md), [0056](../../adr/0056-the-add-on-package-is-reproducible-and-its-version-is-given-at-the-merge.md).
- **As issues:**
  - #502 e #539 (o `WinError 32` no Windows);
  - o mapa #1118 (decisões 2 e 3, tabela de riscos);
  - #1119, #1120, #1121, #1123, #1125, #1126, #1128 e #1129.

**O lançamento `extensao/v5.0.9`:**

- a API: `GET https://api.github.com/repos/vinicius928e8r84/PerpetualMiner/releases/latest` (campos `tag_name`, `published_at`, `immutable`, `assets[].digest`; cabeçalhos `x-ratelimit-limit` e `cache-control`);
- o arquivo `perpetualminer-5.0.9.zip` e, dentro dele, `conexao/perpetualminer.ankiaddon`.

**Anki**, em https://github.com/ankitects/anki, na tag `26.11` (commit `3bd44804`):

- `qt/aqt/addons.py` (`install`, `readManifestFile`, `_install`, `deleteAddon`, `backupUserFiles`, `download_addon`, `fetch_update_info`);
- `qt/aqt/main.py` (`maybe_check_for_addon_updates`);
- `qt/aqt/utils.py` (`send_to_trash`);
- `rslib/src/backend/ankiweb.rs`;
- `pylib/anki/httpclient.py`;
- `qt/pyproject.toml`, `pylib/pyproject.toml`, `uv.lock`.

**AnkiWeb:**

- os termos: https://ankiweb.net/account/terms (seções "Access to the Service" e de complementos);
- a página do complemento: https://ankiweb.net/shared/info/1108882947;
- dois `HEAD` em `https://ankiweb.net/shared/download/1108882947`, um sem a consulta e um com `?v=2.1&p=250900`, só para ver o código e o `Location`. Nada foi baixado do AnkiWeb.

**CPython**, em https://github.com/python/cpython, nas tags `v3.9.25` e `v3.13.18`:

- `Lib/importlib/_bootstrap_external.py` (`FileLoader.get_data`).

**A documentação do Python** (https://docs.python.org/3/, na versão 3.15.3):

- https://docs.python.org/3/library/crypto.html ("Cryptographic Services");
- https://docs.python.org/3/library/os.html (`os.replace`);
- https://docs.python.org/3/library/threading.html (daemon threads).

**Chromium**, em https://chromium.googlesource.com/chromium/src, no `main` (commit `4008c126`):

- `extensions/common/constants.h` (`kDefaultUpdateFrequency`);
- `chrome/browser/extensions/extension_service.cc`.

**Chrome e Chrome Web Store:**

- https://developer.chrome.com/docs/extensions/reference/api/runtime (`runtime.onInstalled`);
- https://developer.chrome.com/docs/webstore/review-process;
- https://developer.chrome.com/docs/webstore/update ("Rollback to a previous version", "Verified CRX Uploads");
- https://developer.chrome.com/docs/webstore/program-policies/policies (a seção de Chrome Apps);
- https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements.

**GitHub:**

- https://docs.github.com/en/rest/releases/releases ("Get the latest release");
- https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api;
- https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases;
- https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity;
- https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments.

**Microsoft:**

- https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-deletefilew;
- https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-movefileexw.

**POSIX:**

- https://pubs.opengroup.org/onlinepubs/9799919799/functions/unlink.html (IEEE Std 1003.1-2024).

**Apple:**

- https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatingLaunchdJobs.html (`KeepAlive`).

**RFC:**

- RFC 8032, "Edwards-Curve Digital Signature Algorithm (EdDSA)": https://www.rfc-editor.org/rfc/rfc8032. Usadas as seções 6, com o código Python, e 7.1, com os vetores de teste.
