# Driving against the real Conexão

Part of [`SKILL.md`](./SKILL.md) (launch, doctor, drive, evidence, cleanup are there).

The ordinary specs talk to `fakes.anki`, a JavaScript copy of the Conexão. For a change to the key, the account or any route that carries state, also drive the real Python owner and its HTTP, outside Anki. `PM_CONEXAO=real` makes the e2e fixtures start `complemento.servidor.Conexao` (`e2e/conexao-real/servir.py`) on a free port with the repo's fake OpenAI and Firestore and the two e2e test browsers already paired (the fixture's `extensao` is paired by default, #192), and send the panel's `127.0.0.1:8766` requests to it. It proves the real Python owner and HTTP, not Anki, OpenAI or Firestore. It is the fixture `conexaoDoTeste`: `await conexaoDoTeste.enviar({ estado: true })` returns `{ cofre, nuvem, pasta, ... }`, the key file the Conexão keeps and what reached the fake Firestore (`pasta` is the data folder, a `pm-conexao-real-*` folder of the temp dir that the fixture deletes at the end).

```bash
PM_CONEXAO=real node scripts/testar.mjs e2e -- <spec>
```

The spec is a scratch one (`e2e/tests/zz-scratch-<run-id>.spec.js`, delete it before committing):

```js
const fs = require('fs'), path = require('path');
const { test, expect } = require('../fixtures');
const { fotografar } = require('../evidencias-mineracao');
test('real Conexão: colar a chave grava o dono no cofre real, com conta vazia e revisão 1', async ({ page, extensao, conexaoDoTeste }) => {
  await page.goto(extensao.url('painel.html#configuracoes/ia'));
  const card = page.locator('#cfg-ia');
  await card.getByRole('textbox', { name: 'Chave da OpenAI' }).fill('sk-proj-chave-de-exemplo-9f3a');
  await card.getByRole('button', { name: 'Conferir e salvar' }).click();
  await expect(card.locator('.cfg-resumo')).toHaveText('••••••••9f3a');
  await fotografar(page, 'conexao-real-colar.png');
  const { cofre, pasta } = await conexaoDoTeste.enviar({ estado: true });
  expect({ conta: cofre.conta, versao: cofre.versao, naoEnviada: cofre.naoEnviada, fim: cofre.chave.slice(-4) })
    .toEqual({ conta: '', versao: 1, naoEnviada: true, fim: '9f3a' });
  expect((fs.statSync(path.join(pasta, 'chaves', 'openai.json')).mode & 0o777).toString(8)).toBe('600');
});
```

A second Chromium profile (the fixture `segundoPerfil`) reaches the same Conexão. For a rest check, read the key file's `versao` every few seconds for 60 s with both profiles open: against the real Conexão it moved once (B's sign-in took the owner from a synced A: 1 → 2) and then stayed.

Traps the hand-made harnesses fell into:

- **`pasta_de_dados.preparar`** must run before the Conexão starts: without it the key folder is missing and every save is a 500 (`FileNotFoundError: …/chaves/openai.json.novo`, and the screen says "Sem chave"). `servir.py` does it.
- **The fakes answer only inside the `with`** (`OpenAIDeMentira`, `FirestoreDeMentira`); a Conexão started after the block ends gets connection refused.
- **Seed old-store state through the service worker before opening the panel**, never with the panel already open: the panel reads it when it loads.
- **A reload is `page.reload()`**: `page.goto` to the same `#` address does not reload.
- **Read the key file only by its last 4 characters** (`dono.chave.slice(-4)`), and never print or save the whole value.
- **Fake keys only.** The fake OpenAI accepts any well-formed one; a real key must never reach this script.

## The test Anki

`PM_CONEXAO=real` runs the Conexão outside Anki. When the proof needs the add-on inside a real Anki (it loads, it listens, a route reaches the collection), use the test Anki, `scripts/anki-de-teste.py` (#896; the owner's decision is in home-repo #62):

- **A real Anki, no screen.** The Qt `offscreen` platform, one per Worker, **one at a time on the host** (a lock; the second proof waits, with no limit, and says so). The host has 4 cores and 3 to 6 GB free: close it at the end of every proof.
- **Its own data folder**, made for the proof under the temp folder (`pm-anki-de-teste-*`), with the add-on built from the checkout (`complemento/empacotar.py`) and paired with the two e2e test browsers. At the end the Anki, what it opened and that folder are gone; nothing else is deleted. `HOME` points inside it, so nothing reaches the owner's files.
- **A free port, never 8766**, chosen for each proof. The add-on takes another port only when its Anki folder has the file `anki-de-teste` and `PM_ANKI_DE_TESTE_PORTA` names it (`complemento/anki_de_teste.py`); in any other Anki the variable means nothing. A test Anki without a good port does not start the Conexão: it never falls back to 8766. The 8766 gets no reservation and no lock.
- **The browser is sent to that port** as above: the `context.route` that swaps `:8766` for the port, now read from `PM_ANKI_PORTA` (or from the `--pronto` file).

```bash
.agents/skills/verify-perpetualminer/scripts/anki-de-teste.py preparar    # once per host: the Anki's venv and the screen libraries (no root)
.agents/skills/verify-perpetualminer/scripts/anki-de-teste.py --pronto /tmp/anki-<run-id>.json -- \
  .agents/skills/verify-perpetualminer/scripts/drive.sh <run-id> zz-scratch-<run-id>.spec
```

`--pronto` writes `{porta, pasta, base}` when the Conexão answers `GET /health` and deletes the file at the end; the command's exit code is the proof's. The Anki is the `aqt` version in `VERSAO_DO_ANKI` (a venv in `~/.cache/pm-anki-de-teste`, `PM_ANKI_DE_TESTE_HOME`). It proves the add-on loads and answers inside a real Anki; it does not prove the opener or the login item (no Mac or Windows here: those go through the Mac lock, `no-mac.sh`).
