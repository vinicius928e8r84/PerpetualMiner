# Reportar bug in the Painel

The foot of the Painel's sidebar has a fixed item, **Reportar bug** (*Algo errado? Conte aqui.*), on every area. It opens a small box: one optional field, one **Enviar** button, and (only the first time) the consent line with **Entendi**. Sending builds the relato (a closed public list of technical facts, plus the installation id, plus the filtered text) and posts it to the relato Worker. The answer is a notice: **Relato enviado** (with **Ver** when the answer carries the issue link) or **Não deu para enviar agora**. With no internet, the Worker down or the limit hit, the relato is saved without asking and leaves on its own: the notice is **Relato guardado. Sai sozinho quando a internet voltar.**, the item shows a seal with the count and the Painel shows **N relatos guardados · Tentar agora**.

## Sub-features

- `relato-shortcut` the Reportar shortcut (default Alt+R, `pm_atalho_reportar`, recorded in Configurações › Atalhos) opens the same box in any area, in the Boas-vindas (with `boas-vindas/passo-N` and the step's state) and in Minerar de uma foto, unless a modal is already open or the focus is in a text field; the relato says `publico.por: 'atalho'` and `publico.atalhos.reportar`.
- `relato-item` the item sits at the foot of the sidebar in every area (Frases, Conexão com o Anki, Configurações), with its hint on the wide sidebar and only the bug icon on the rail.
- `relato-box` the box has the field focused, only **Enviar** (no Cancelar), the X, and no key written anywhere; Esc closes without sending; Ctrl/Cmd+Enter sends.
- `relato-consent` the first time shows `O relato leva uma captura da tela e dados técnicos, que só o dono vê.` with **Entendi**; **Enviar** and Ctrl+Enter do nothing before it; after it `pm_relato_consentido` is `true` and the line never comes back.
- `relato-payload` an empty text still sends; the body is the closed list (`formato`, `instalacao`, `publico`, `privado`, `descricao`), `publico.tela` names the area, `publico.por` is `lugar-fixo`, and nothing personal from the storage (key, e-mail, name, Frase text, Baralho name) travels; the text loses addresses, e-mails, paths and keys, and is cut at 2,000 characters.
- `relato-log` the relato carries the recent log: `publico.erros` (the ring of the last 20 errors: context, name, file and line of the package, `vezes`, `quando`; no message), `publico.idDoUltimoErro` (the short id like `e-7f3a` of the newest) and `publico.trilha` (the last 30 steps, `ha`/`tipo`/`codigo`, `tela`/`mensagem`/`acao`, an `acao` with `resultado`); `privado.mensagensDosErros` has each error's message through the filter. Errors come from `error` and `unhandledrejection` in the service worker, Painel, popup, Minerar de uma foto and the content script (the site's own errors never enter); they are kept in `pm_log_erros` and `pm_log_trilha`, and a failure to write never changes the result of mining.
- `relato-answer` 201 and 200 (repeated) show **Relato enviado** with **Ver** (opens the GitHub issue in a new tab); 202 shows it without **Ver**; 429, 5xx and no network save the relato (see `relato-queue`); 400 shows **Não deu para enviar agora** and the relato is dropped.
- `relato-frase` each Frase card of the list has the bug (*Reportar um problema nesta frase*, PAI-30) among its actions, before Apagar; it shows with them on hover and on keyboard focus, and one click opens the same box. That relato says `publico.por: frase-da-lista`; `publico.frase` has only list values and a count (`fonte`, `idioma` `en`/`ru`, `palavra` `auto`/`termo`, `estado` `enviada`/`pendente`, `termos`), never the text, Título or Detalhe; `privado.frase` has the text, the Palavras (one per Termo) and the Contexto (Fonte, Título, Detalhe). No other Frase of the Histórico goes. The sidebar item stays `lugar-fixo`, with no `frase`.
- `relato-boas-vindas-foto` the same box from the Boas-vindas step list (`bv-relato` in [boas-vindas](./boas-vindas.md): `boas-vindas/passo-N` and the step's state) and from the top of Minerar de uma foto (`foto-relato` in [minerar-foto](./minerar-foto.md): each photo's state, type and size, never the name or the image).
- `relato-queue` `pm_relatos_guardados` keeps up to 20 relatos (the 21st pushes the oldest out), in the order made. They leave when the browser comes back online (the Painel hears it), on the `pm-relatos-guardados` alarm (every 15 min, only while there is a relato), at browser start and on **Tentar agora**. A 4xx that is not 429 drops the relato; a 429 holds the whole queue until its `tentarDepoisDe` (15 min when it has none, at most a day), also for **Tentar agora**. The seal and the strip disappear when the queue is empty.

## How to get to it (user POV)

- Sidebar › **Reportar bug** (`painel/painel.html`, any area).
- Frases › hover (or Tab into) a card › the bug icon among the actions.

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos` (`e2e/fakes/relatos.js`), which answers with the examples of `relato/contrato/exemplos.json`.

- **Flow.** `drive.sh relato relato-do-painel.spec`. Individual titles: `-g "o item"`, `-g "só o Enviar"`, `-g "o consentimento"`, `-g "descrição vazia"`, `-g "filtrada"`, `-g "Ctrl+Enter"`, `-g "resposta"`, `-g "falha de envio"`. The queue: `drive.sh relato relato-fila.spec` (`fakes.relatos.cortarARede()` / `devolverARede()` make the Worker unreachable; the 429 wait is moved in the service worker with `adiantarORelogioDoServiceWorker`). The body that left is read with `fakes.relatos.relatosRecebidos()`; the consent and the installation id with `extensao.lerStorage(['pm_relato_consentido', 'pm_instalacao'])`.
- **From a Frase.** `drive.sh relato relato-da-frase.spec` (`-g "o inseto está"`: order, hover, focus and the box; `-g "frase-da-lista"`: the body; `-g "lugar-fixo"`: the sidebar item without a Frase).
- **Shortcut.** `drive.sh relato relato-atalho.spec` (`-g "no Painel"`, `-g "na Boas-vindas"`, `-g "outro Alt\+R"`).
- **Recent log.** `drive.sh relato log-recente.spec` (errors thrown on purpose in each context, the site's error that does not enter, repeat counting, the 21st dropping the oldest, `acao MINERAR falhou` + `mensagem MIN-03`, the body the fake Worker receives). The ring and the trail are read with `extensao.lerStorage(['pm_log_erros', 'pm_log_trilha'])`.
- **Looks.** `relato-do-painel-visual.spec.js` (wide sidebar 1280 px and rail 900 px; the references wait for the owner, `test.fixme`). The bug on the card: `painel-frases-visual.spec.js -g "ações do cartão"` (`frases-acoes-do-cartao.png`).

## Gotchas

- The Worker address is a provisional domain (`RelatoEnvio.ENDERECO_DO_WORKER`); the e2e fake answers at it.
- The browser `online` event fires in the Painel page, not in the service worker; that is why the Painel is who asks for the retry when the internet is back (the alarm covers the Painel being closed).
