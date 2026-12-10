# Reportar in the popup

The popup header has **Reportar** on the right (2 clicks from anywhere: the extension icon, then Reportar). It opens the same relato box as the Painel, inside the popup (the box sits at the top, so it fits in 340×600). The popup relato carries **no capture**: its own part is the state of the Mineração automática tiles and the popup line warning (POP-16, POP-17), read from what the popup shows at the click. With saved relatos, the Reportar shows a seal with the count and the popup shows **N relatos guardados · Tentar agora** at the top of the body.

## Sub-features

- `relato-popup-item` **Reportar** sits in the header, right side, on every popup state; its accessible name is `Reportar` and its description is `N relatos guardados` when there are any; Tab visits it first, before **Abrir painel**, with a visible focus.
- `relato-popup-box` the box opens inside the popup (top-aligned), with the field focused and the one-time consent, as in [relato-do-painel.md](./relato-do-painel.md) › `relato-box`, `relato-attach` and `relato-consent`.
- `relato-popup-payload` `publico.tela` is `popup`, `publico.por` is `lugar-fixo`, `publico.janela` is the popup size; `publico.popup` is `{ quadrosDaMineracao: { en, ru }, aviso }`: each tile is `carregando`, `falhou`, `desligada`, `ligada`, `no_limite` or `esperando_o_anki`, and `aviso` is `POP-16`, `POP-17` or `null` (a closed list in `RelatoMontagem`; anything else leaves as `null`); `privado` has no capture.
- `relato-popup-queue` with relatos in `pm_relatos_guardados` the Reportar shows the seal with the count and the popup shows the line; **Tentar agora** sends the queue (`RELATOS_TENTAR_AGORA`), and the seal and the line go away when it is empty. The queue itself is [relato-do-painel.md](./relato-do-painel.md) › `relato-queue`.

## How to get to it (user POV)

- Click the PerpetualMiner icon on the toolbar › **Reportar** (the harness opens `popup/popup.html` as a page of the extension).

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos`.

- **Flow.** `drive.sh relato relato-do-popup.spec`. Individual titles: `-g "cabeçalho"`, `-g "quadros"`, `-g "POP-16"`, `-g "POP-17"`, `-g "Tentar agora"`, `-g "primeira parada"`, `-g "sem rede"`. The body that left is read with `fakes.relatos.relatosRecebidos()`; the queue with `extensao.lerStorage(['pm_relatos_guardados'])`.
- **Looks.** `relato-do-popup-visual.spec.js` (340×600: the seal and the line in both themes, the box with the consent and written; the references wait for the owner, `test.fixme`). `popup-visual.spec.js` shows the Reportar in the header of every popup state.
- **Real proof.** `node scripts/prova/roteiros/981-conduzir.js <evidence folder>` (`scripts/prova/roteiros/981.md`).

## Gotchas

- The real popup is a Chrome bubble the harness cannot click; the specs load the same page in a tab at 340×600.
- The tile state is read from the screen at the click on Reportar, not from the storage: it is what the person saw.
- **Anexar imagem** in the bubble opens Chrome's native file picker; on Windows and Linux the bubble can lose focus and close when the picker opens (the box and its text go with it). The harness cannot see this (it intercepts the picker); paste and drop work in the bubble. Check it by hand in a real bubble.
