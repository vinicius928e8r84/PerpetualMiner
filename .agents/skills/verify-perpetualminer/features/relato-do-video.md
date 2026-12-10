# Reportar no vídeo

Over the video, the overlay has a small circle with the bug above the mine button (it shows with the mouse on the button), the **Frase errada? Reportar** that opens by itself right after a mining, and a **Reportar** inside every failure notice (MIN-03, MIN-04, MIN-10). Any of them opens the relato box inside the player (Shadow DOM, works in full screen); the video pauses on open and resumes on close only if it was playing. The relato is built from the video page and sent by the service worker (`RELATAR_DO_VIDEO`).

## Sub-features

- `relato-video-circulo` the circle is hidden until the mouse is on the mine button, sits above it, and opens the box.
- `relato-video-player` the box covers only the player, keeps the field focused, has no Ctrl+Enter text; keys typed in it do not reach the site's player.
- `relato-video-pausa` a playing video pauses on open and plays again on close; a paused one stays paused.
- `relato-video-frase-errada` after a mining the circle opens as **Frase errada? Reportar**, keeps that name and size under the mouse, and goes away with the notice; the relato says `por: frase-errada` and carries the Frase with Palavras and Contexto.
- `relato-video-aviso` a failure notice has **Reportar**; it waits while the mouse is on it; the relato says `por: aviso-de-erro` with the code, and MIN-03 carries the text that was tried.
- `relato-video-resposta` the pill says **Relato enviado** with **Ver** (opens the issue in a new tab, and the pill waits while the mouse is on it); with no answer from the Worker it says **Relato guardado. Sai sozinho quando a internet voltar.**; a refusal says **Não deu para enviar agora**.
- `relato-video-iframe` with the player in a cross-origin iframe the circle, the box and the notice stay inside the iframe.
- `relato-video-atalho` on a page with a video, the Reportar shortcut (default Alt+R, `pm_atalho_reportar`) opens the box inside the player and the relato says `por: atalho`; in a text field of the site, or on a page with no video, the key goes to the site untouched.
- `relato-video-anexos` the box in the player attaches images like the Painel's ([relato-do-painel.md](./relato-do-painel.md) › `relato-attach`); the content script sends them with the relato and the service worker filters them again before `privado.anexos`.
- `relato-video-foco` closing the box returns the focus to the mine button.
- `relato-video-parte-publica` Fonte, reader (`tabela`, `faixa-nativa`, `visual`, `nenhum`), videos, full screen, playing, Idioma of the last capture, last result, button place.
- `relato-video-parte-privada` clean address (no query or hash), caption text and its shape (tag, classes, attribute names of the element and up to 3 ancestors), current time and duration.

## How to get to it (user POV)

- A page with a video and a caption › mouse on the mine button › the circle; or **Alt+S** › **Frase errada? Reportar**; or a failed mining › **Reportar**.

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. The Worker is the fake `fakes.relatos`.

- **Flow.** `drive.sh relato relato-do-video.spec`; read the body with `fakes.relatos.relatosRecebidos()`.
- **Shortcut.** `drive.sh relato relato-atalho.spec` (`-g "no vídeo"`, `-g "não é engolido"`).
- **Looks.** `overlay-visual.spec.js` (hover, MIN-01..04, MIN-10 now show the circle and the Reportar).

## Gotchas

- `publico.video.tocando` is whether the video was playing when the box opened, not at send time.
- A live stream has no duration: `tempoDoVideo.duracao` is left out.
- The screen capture in the video is a later slice (#985).
