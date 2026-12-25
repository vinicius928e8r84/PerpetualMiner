# Atalhos

Configurações › Atalhos is where a person records the key combination (or an extra mouse button) for **Minerar** (default Alt+S: the caption while a video plays with one on screen; otherwise the selected text, or the caption when nothing is selected) and **Reportar** (default Alt+R, opens the report box of the current screen). They apply to every page open in Chrome without reloading it; the popup footer follows them.

## Sub-features

- `atalhos-card` the card shows the two rows with the current shortcut (`Alt+S` and `Alt+R`; `Sem atalho` dashed when Minerar has none) and a **Gravar atalho** per row; a shortcut stored with an English label (`Alt+Mouse Back`) shows in Portuguese (`Alt+Botão voltar`); the closed row summarises (`Minerar Ctrl+Shift+K`).
- `atalhos-record` recording: the next combination becomes the shortcut (`pm_atalho_legenda` with `type`, `code`, modifiers), the pill says `Pressione as teclas ou um botão extra do mouse…`, the button becomes **Cancelar** and the other row's is unavailable. A key without Ctrl, Alt or Shift (not even with Meta) and only modifier keys do not record; Esc without modifier cancels; leaving the card cancels; left and right mouse clicks do not record; an extra mouse button does (and the page does not navigate back while recording).
- `atalhos-duplicate` a shortcut already used by another action is refused with `Esse atalho já é do Minerar. Grave outro.` (or `… do Reportar.`, danger colour); recording goes on and nothing is stored until a free combination is pressed.
- `atalhos-restore` **Restaurar atalhos padrão** appears only when something is off the default (`Padrão: Minerar em Alt+S, Reportar em Alt+R.`), stores legenda Alt+S, the old selection shortcut (`pm_atalho`) none and `pm_atalho_reportar` Alt+R at once, with no confirm, modal or toast, and keeps the focus on the first row's button.
- `atalhos-reportar` the Reportar row (`pm_atalho_reportar`) applies at once in the Painel and in an open player; `Alt+R` is written nowhere else (not in the Boas-vindas, the popup, the overlay or Minerar de uma foto), and the Boas-vindas shortcut step records only Minerar.
- `atalhos-reportar-tomado` when Minerar or the old selection shortcut already holds the Reportar key (recorded before Reportar existed), the mining shortcut keeps it: the key mines and no box opens, in the video or in the Painel; the Reportar row says `Esse atalho também é do Minerar, que fica com ele. Grave outro.` (CFG-47, danger colour) until another key is recorded for it.
- `atalhos-effect` a new combination mines in an already open player without reloading; the old default stops mining; with no Minerar shortcut, Alt+S does not mine.
- `atalhos-unico` with the video playing and a caption on screen, Minerar mines the caption even with text selected; with the video paused, no caption or no video, it mines the selection; with nothing selected, the caption. A selection shortcut recorded before #1187 (`pm_atalho`) still mines only the selection: the Minerar row says `Seu atalho antigo de seleção, Alt+E, continua valendo.` until the same key is recorded in Minerar, which joins the two.

## How to get to it (user POV)

- Sidebar › **Configurações** › **Atalhos** (`painel/painel.html#configuracoes/atalhos`).
- The popup footer's **Mudar atalho** (or **Definir atalho** when none) opens the same card.

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. Recording is driven by real key presses (`page.keyboard.press`); the stored result is read with `extensao.lerStorage`.

- **Card and recording.** `drive.sh atalhos configuracoes-atalhos.spec`. `-g "aberto, o card mostra"`: `Alt+S` and `Alt+R`, no Restaurar. `-g "gravar Ctrl\+Shift\+K"`: after recording, the row says `Ctrl+Shift+K`, `pm_atalho_legenda` matches `{ type: 'keyboard', code: 'KeyK', ctrlKey: true, shiftKey: true, altKey: false }`, and in an open player Alt+S mines nothing while Ctrl+Shift+K saves the caption.
- **One shortcut for both.** `drive.sh atalhos atalho-unico.spec`: selection and caption with Alt+S (video playing, paused, without a caption, no video), full screen, a recorded key and mouse button, the old selection shortcut and joining it.
- **Refused and restore.** `-g "um atalho repetido é recusado"` (stored shortcuts stay `{}` until `Alt+D`), `-g "Restaurar atalhos padrão só aparece"` (`pm_atalho` null, `pm_atalho_legenda` Alt+S, zero `confirm()` calls).
- **Reportar.** `drive.sh atalhos relato-atalho.spec` (`-g "Configurações > Atalhos"`: the row, recording `Ctrl+Shift+B`, the conflict both ways, restore; `-g "fica com a tecla"`: a mining shortcut already on Alt+R; `-g "só aparece escrito"`: the text search across the screens).
- **Edges.** `-g "Esc sem modificador"`, `-g "uma tecla sem Ctrl"`, `-g "sair do card cancela"`, `-g "clique esquerdo e direito"`, `-g "botão voltar"`, `-g "pelo teclado"`, `-g "o leitor de tela ouve"`, and the reduced-motion pairs (`-g "movimento reduzido"`).

## Gotchas

- Native shortcuts of Chrome or the system (and shortcuts the OS swallows) never reach the page; the specs press keys inside the page. A combination that works in the harness can still be taken by the person's browser.
- The mouse back button is recorded by its `button` number (`3`) and a stored English label (`Alt+Mouse Back`) is shown in Portuguese; the spec seeds that one only to prove the label.
- A spec that records another shortcut changes it only in that test's profile.
