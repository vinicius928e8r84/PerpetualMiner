# Reportar bug in the Painel

The foot of the Painel's sidebar has a fixed item, **Reportar bug** (*Algo errado? Conte aqui.*), on every area. It opens a small box: one optional field, one **Enviar** button, and (only the first time) the consent line with **Entendi**. Sending builds the relato (a closed public list of technical facts, plus the installation id, plus the filtered text) and posts it to the relato Worker. The answer is a notice: **Relato enviado** (with **Ver** when the answer carries the issue link) or **Não deu para enviar agora**. The queue, the seal and the retry are a later slice (#972).

## Sub-features

- `relato-item` the item sits at the foot of the sidebar in every area (Frases, Conexão com o Anki, Configurações), with its hint on the wide sidebar and only the bug icon on the rail.
- `relato-box` the box has the field focused, only **Enviar** (no Cancelar), the X, and no key written anywhere; Esc closes without sending; Ctrl/Cmd+Enter sends.
- `relato-consent` the first time shows `O relato leva uma captura da tela e dados técnicos, que só o dono vê.` with **Entendi**; **Enviar** and Ctrl+Enter do nothing before it; after it `pm_relato_consentido` is `true` and the line never comes back.
- `relato-payload` an empty text still sends; the body is the closed list (`formato`, `instalacao`, `publico`, `privado`, `descricao`), `publico.tela` names the area, `publico.por` is `lugar-fixo`, and nothing personal from the storage (key, e-mail, name, Frase text, Baralho name) travels; the text loses addresses, e-mails, paths and keys, and is cut at 2,000 characters.
- `relato-log` the relato carries the recent log: `publico.erros` (the ring of the last 20 errors: context, name, file and line of the package, `vezes`, `quando`; no message), `publico.idDoUltimoErro` (the short id like `e-7f3a` of the newest) and `publico.trilha` (the last 30 steps, `ha`/`tipo`/`codigo`, `tela`/`mensagem`/`acao`, an `acao` with `resultado`); `privado.mensagensDosErros` has each error's message through the filter. Errors come from `error` and `unhandledrejection` in the service worker, Painel, popup, Minerar de uma foto and the content script (the site's own errors never enter); they are kept in `pm_log_erros` and `pm_log_trilha`, and a failure to write never changes the result of mining.
- `relato-answer` 201 and 200 (repeated) show **Relato enviado** with **Ver** (opens the GitHub issue in a new tab); 202 shows it without **Ver**; 429, 5xx, 400 and no network show **Não deu para enviar agora**.

## How to get to it (user POV)

- Sidebar › **Reportar bug** (`painel/painel.html`, any area).

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos` (`e2e/fakes/relatos.js`), which answers with the examples of `relato/contrato/exemplos.json`.

- **Flow.** `drive.sh relato relato-do-painel.spec`. Individual titles: `-g "o item"`, `-g "só o Enviar"`, `-g "o consentimento"`, `-g "descrição vazia"`, `-g "filtrada"`, `-g "Ctrl+Enter"`, `-g "resposta"`, `-g "falha de envio"`. The body that left is read with `fakes.relatos.relatosRecebidos()`; the consent and the installation id with `extensao.lerStorage(['pm_relato_consentido', 'pm_instalacao'])`.
- **Recent log.** `drive.sh relato log-recente.spec` (errors thrown on purpose in each context, the site's error that does not enter, repeat counting, the 21st dropping the oldest, `acao MINERAR falhou` + `mensagem MIN-03`, the body the fake Worker receives). The ring and the trail are read with `extensao.lerStorage(['pm_log_erros', 'pm_log_trilha'])`.
- **Looks.** `relato-do-painel-visual.spec.js` (wide sidebar 1280 px and rail 900 px; the references wait for the owner, `test.fixme`).

## Gotchas

- The Worker address is a provisional domain (`RelatoEnvio.ENDERECO_DO_WORKER`); the e2e fake answers at it.
- Nothing is kept when the sending fails in this slice.
