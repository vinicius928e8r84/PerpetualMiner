# Site sem suporte

On a page with a video where the search for a caption ends with no source, the mine button gives way to a small circle with an amber dot; with the mouse (or the keyboard focus) on it, it widens to **Sem suporte · Pedir este site**. The search ends after a mining attempt that finds no caption (MIN-04) or after 60 s of the video playing with no caption read; until then the normal button stays. Any caption found brings the normal button back for good, and a `<track>` that is showing counts as found even between two lines. The players table never decides: YouTube or Netflix with the captions off also becomes Site sem suporte. The popup on that tab starts with **Este site ainda não tem suporte.** across the full width (up to 4 lines at 340 px), naming the person's Minerar shortcut, and a single **Pedir este site** below it, with no Reportar in the header.

## Sub-features

- `sem-suporte-tentativa` a failed Alt+S (MIN-04) ends the search: once the notice closes, the circle replaces the button; Alt+S still tries and still says MIN-04.
- `sem-suporte-60s` 60 s of the video playing with no caption ends the search; a paused video does not count.
- `sem-suporte-volta` a caption that shows up later brings the normal button back, and it stays.
- `sem-suporte-track` a page with a showing `<track>` keeps the button, also with no line on screen.
- `sem-suporte-circulo` the circle opens the box **Pedir este site** with “Site sem suporte.” already in the field; the relato says `por: site-sem-suporte`, `leitor: nenhum`, `tentado` (table, track, visual candidates) and keeps the clean address in the private part.
- `sem-suporte-popup` the popup on that tab starts with the notice, one button, no header Reportar; the relato says `tela: popup` with the same video data. On a tab that mines there is no notice.

## How to get to it (user POV)

- A page with a video and no caption › **Alt+S** › close the notice › the circle. Or let the video play for a minute.
- With the circle on the tab › click the extension icon › the popup notice.

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos`.

- **Flow.** `drive.sh sem-suporte site-sem-suporte.spec`; the page is `paginas.url('player-sem-legenda.html')`. The 60 s run on the tab's virtual time (`pararOTempoDaAba` in `e2e/relogio-parado.js`).
- **Looks.** `site-sem-suporte-visual.spec.js` (the circle, its name, the box, the popup notice in both themes), waiting for the owner's approval.
- **Real browser.** `node scripts/prova/roteiros/983-conduzir.js <evidências>` (about 2 min, real clock; a page served at `www.youtube.com` with the captions off and then on).

## Gotchas

- The Playwright clock does not reach the content script's isolated world: use `pararOTempoDaAba`, not `relogioParado`, for the 60 s.
- `chrome.action.openPopup` cannot be driven from the e2e harness; the spec opens the popup as an inactive tab in the player's window, so its active tab is still the player.
- While the MIN-04 notice is open the pill shows the mine button; the circle comes after the notice closes.
