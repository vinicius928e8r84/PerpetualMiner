# Reportar bug in the Painel

The foot of the Painel's sidebar has a fixed item, **Reportar bug** (*Algo errado? Conte aqui.*), on every area. It opens a small box: one optional field, one **Enviar** button, and (only the first time) the consent line with **Entendi**. Sending builds the relato (a closed public list of technical facts, plus the installation id, plus the filtered text) and posts it to the relato Worker. The answer is a notice: **Relato enviado** (with **Ver** when the answer carries the issue link) or **Não deu para enviar agora**. With no internet, the Worker down or the limit hit, the relato is saved without asking and leaves on its own: the notice is **Relato guardado. Sai sozinho quando a internet voltar.**, the item shows a seal with the count and the Painel shows **N relatos guardados · Tentar agora**.

## Sub-features

- `relato-item` the item sits at the foot of the sidebar in every area (Frases, Conexão com o Anki, Configurações), with its hint on the wide sidebar and only the bug icon on the rail.
- `relato-box` the box has the field focused, only **Enviar** (no Cancelar), the X, and no key written anywhere; Esc closes without sending; Ctrl/Cmd+Enter sends.
- `relato-consent` the first time shows `O relato leva uma captura da tela e dados técnicos, que só o dono vê.` with **Entendi**; **Enviar** and Ctrl+Enter do nothing before it; after it `pm_relato_consentido` is `true` and the line never comes back.
- `relato-payload` an empty text still sends; the body is the closed list (`formato`, `instalacao`, `publico`, `privado: {}`, `descricao`), `publico.tela` names the area, `publico.por` is `lugar-fixo`, and nothing personal from the storage (key, e-mail, name, Frase text, Baralho name) travels; the text loses addresses, e-mails, paths and keys, and is cut at 2,000 characters.
- `relato-answer` 201 and 200 (repeated) show **Relato enviado** with **Ver** (opens the GitHub issue in a new tab); 202 shows it without **Ver**; 429, 5xx and no network save the relato (see `relato-queue`); 400 shows **Não deu para enviar agora** and the relato is dropped.
- `relato-queue` `pm_relatos_guardados` keeps up to 20 relatos (the 21st pushes the oldest out), in the order made. They leave when the browser comes back online (the Painel hears it), on the `pm-relatos-guardados` alarm (every 15 min, only while there is a relato), at browser start and on **Tentar agora**. A 4xx that is not 429 drops the relato; a 429 holds the whole queue until its `tentarDepoisDe` (15 min when it has none, at most a day), also for **Tentar agora**. The seal and the strip disappear when the queue is empty.

## How to get to it (user POV)

- Sidebar › **Reportar bug** (`painel/painel.html`, any area).

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos` (`e2e/fakes/relatos.js`), which answers with the examples of `relato/contrato/exemplos.json`.

- **Flow.** `drive.sh relato relato-do-painel.spec`. Individual titles: `-g "o item"`, `-g "só o Enviar"`, `-g "o consentimento"`, `-g "descrição vazia"`, `-g "filtrada"`, `-g "Ctrl+Enter"`, `-g "resposta"`, `-g "falha de envio"`. The queue: `drive.sh relato relato-fila.spec` (`fakes.relatos.cortarARede()` / `devolverARede()` make the Worker unreachable; the 429 wait is moved in the service worker with `adiantarORelogioDoServiceWorker`). The body that left is read with `fakes.relatos.relatosRecebidos()`; the consent and the installation id with `extensao.lerStorage(['pm_relato_consentido', 'pm_instalacao'])`.
- **Looks.** `relato-do-painel-visual.spec.js` (wide sidebar 1280 px and rail 900 px; the references wait for the owner, `test.fixme`).

## Gotchas

- The Worker address is a provisional domain (`RelatoEnvio.ENDERECO_DO_WORKER`); the e2e fake answers at it.
- The browser `online` event fires in the Painel page, not in the service worker; that is why the Painel is who asks for the retry when the internet is back (the alarm covers the Painel being closed).
