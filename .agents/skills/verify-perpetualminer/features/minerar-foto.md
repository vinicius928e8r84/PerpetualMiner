# Mine from a photo

`bookreader/bookreader.html` ("Minerar de uma foto") lets a person upload photos of marked book pages, have Gemini Vision read the marked passages, pick which phrases to keep and mine them into the history with Fonte Livro and the typed book title.

## Sub-features

- `foto-read-one` one photo stops at the preview; `Ler marcações` reads it, the column lists the phrases, all checked.
- `foto-read-many` several photos skip the preview and are read in sequence with per-photo status and progress.
- `foto-mine` `Minerar N frases` stores the checked phrases with `contexto { fonte: 'livro', titulo: <Livro> }`, toast `N frases mineradas`.
- `foto-edit-select` edit a phrase in place; `Selecionar todas` is tri-state; the button counts only the checked.
- `foto-errors` Gemini with no marks (`Sem marcações`), rate limit, rejected key (leads to Configurações), no network, blocked answer: each says the real cause.
- `foto-cancel-restart` Cancelar halfway keeps the phrases already read; Recomeçar asks before dropping unmined phrases; Tentar de novo rereads one photo.
- `foto-relato` **Reportar** at the top, beside Voltar ao painel (they wrap together on a narrow window), opens the relato box of [relato-do-painel](./relato-do-painel.md) in one click. The relato says `publico.tela: minerar-foto`, `por: lugar-fixo`, and `publico.fotos` with `quantas` and, for up to 10 photos, `estado` (`lida`, `falhou`, or `null` while ready, queued, reading or cancelled), `codigo` (the Voz code of the failure, `FOT-11` or `GLB-01`, only when it failed), `tipo` (the MIME) and `tamanho` (bytes). Never the file name, the image, the phrases or the Livro. The box attaches images like the Painel's (`relato-attach`); they go only in `privado.anexos`, and an image dropped on the open box is the relato's: it never enters the photo queue. The Reportar shortcut (Alt+R, `relato-shortcut` of [relato-do-painel](./relato-do-painel.md)) opens the same box with `por: atalho`, unless the box is already open or the focus is in a text field (the Livro). The notice of the photo that failed (*Não deu para ler a foto N.*) has **Reportar** before its X; that relato says `por: aviso-de-erro` and `codigo: FOT-11` (`drive.sh foto-relato relato-no-aviso.spec -g foto`).
- `foto-book` the typed `Livro` is remembered next visit; empty becomes Título `Físico/Livro`.

## How to get to it (user POV)

- Panel › Frases › **Minerar frases** menu › **Foto** (opens a new tab), or the **Foto ↗** button beside the tabs of the Colar/Arquivo modal.
- Open `chrome-extension://<id>/bookreader/bookreader.html` (every recipe below does).
- Needs a Gemini key (Configurações › Chave do Gemini, or Boas-vindas step 6).

## Driving it with the Playwright e2e harness

Preconditions:

- `doctor.sh` green. The specs write `geminiApiKey: 'chave-de-teste'`, load `bookreader/bookreader.html`, upload a 1×1 PNG with `page.locator('#foto-arquivo').setInputFiles(...)` and set what Gemini answers with `fakes.gemini.responderFrases([...])`. Gemini is faked at HTTP; no real vision runs.

- **One photo, read and mine (`foto-read-one`, `foto-mine`, `foto-book`).** Run `drive.sh foto-uma minerar-foto.spec -g "uma foto: prévia, leitura"`. Observable: after typing `Atomic Habits` in the `Livro` field and uploading `pagina.png`, the preview text `Confira se as marcações aparecem na foto` shows and Gemini was not called yet; `Ler marcações` leaves the item `3 frases`, three checked checkboxes named by their text, button `Minerar 3 frases`; the Gemini fake saw the key `chave-de-teste` in the `x-goog-api-key` header; clicking it shows toast `3 frases mineradas`, and `frases()` has 3 entries with `contexto { fonte: 'livro', titulo: 'Atomic Habits', detalhe: '' }`, `idioma 'Inglês'`. Evidence: `c1-foto-minerada.png`, `c1-foto-minerada.json`.
- **The key is in the header, not the URL (`foto-read-one`).** `drive.sh foto-chave minerar-foto-chave.spec -g "a chave do Gemini vai no cabeçalho"`. Observable: one Gemini call whose `chave` is `chave-de-teste` and whose `url` is the bare `…gemini-3-flash-preview:generateContent` (no `?key=`), the three phrases mined, `geminiApiKey` unchanged.
- **Entry from the panel.** `drive.sh foto-menu painel-minerar-frases.spec -g "Foto abre Minerar de uma foto numa aba nova"` and `-g "Foto ↗, ao lado das abas"`. Observable: a new tab at `…/bookreader/bookreader.html`, the menu or modal closed.
- **Edit and select (`foto-edit-select`).** `-g "a frase editada na lista"` (the edited text is what is stored) and `-g "Selecionar todas” marca e desmarca"` (tri-state, button counts only the checked).
- **Book title (`foto-book`).** `-g "o Livro digitado volta preenchido"` and `-g "com o Livro em branco"` (Título `Físico/Livro`).
- **Several photos (`foto-read-many`).** `-g "várias fotos pulam a prévia"`.
- **Errors (`foto-errors`).** `-g "o Gemini sem marcações"`, `-g "o Gemini com pedidos demais"` (rate limit), `-g "a chave recusada pelo Gemini"`, `-g "sem rede, a foto falha"`.
- **A file that does not open (`foto-errors`).** `drive.sh foto-nao-abre minerar-foto-que-nao-abre.spec`. Three files dropped, the 2nd deleted from the disk first. Observable: `a.png` and `c.png` are read and mined; `sumida.png` is not in the queue and is named in the Detalhes of the `Não deu para abrir esse arquivo` aviso; `Esse arquivo não é uma foto` appears nowhere.
- **Blocked answer (`foto-errors`).** `drive.sh foto-bloqueada minerar-foto.spec -g "uma resposta do Gemini sem texto"`. The fake answers as a request blocked for `SAFETY`. Observable: the photo shows `Falhou`, the column says `Não deu para ler a foto` and `Algo deu errado. Tente de novo.`, and `Sem marcações` appears nowhere.
- **Reread one photo (`foto-cancel-restart`).** `drive.sh foto-reler minerar-foto.spec -g "lê só aquela foto"`. Three photos: the 2nd fails, the 3rd has no marks. Observable: only `b.png` has `Tentar de novo` (3 Gemini calls so far); after clicking it `b.png` shows `2 frases`, `a.png` still `3 frases`, `c.png` still `Sem marcações`, exactly 4 Gemini calls in all, no failure warning, and the button says `Minerar 5 frases`.
- **Reportar (`foto-relato`).** `drive.sh foto-relato relato-da-foto.spec` (`-g "fica no topo"`: the button and the box; `-g "sem nome de arquivo"`: three photos, one read, one failed by the rate limit, one reading, and nothing personal in the body; `-g "zero fotos"`: the empty page and the consent; `-g "Alt\+R"`: the shortcut, not in the Livro field and not twice). The body is read with `fakes.relatos.relatosRecebidos()`.
- **Cancel and restart (`foto-cancel-restart`).** `-g "4 fotos, Cancelar depois da 2ª"`, `-g "Recomeçar com frases não mineradas"`.

## Gotchas

- The photo content is irrelevant to the fake: the answer comes from `responderFrases`. Do not claim this proves Gemini's reading quality.
- Click Minerar twice and nothing is stored twice; the mined phrases turn `Minerada` and leave the button's count (`minerar e clicar de novo`).
- A service worker that answers without confirming the write leaves the phrase un-"Minerada" (`um service worker que responde sem confirmar`); the specs inject that fault at the storage boundary.
- Clock/animation: the visual spec masks the toast; do not compare the toast pixel-wise.
- `minerar-foto-visual.spec.js` baselines use `pages/pagina-marcada.png`; they are Linux references: update them only on Linux, and only when the page's look changes on purpose (the owner approves them in `e2e/aprovados-visuais/`).
