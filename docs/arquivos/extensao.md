# Arquivos da extensão

O papel de cada arquivo da raiz, de `lib/` e de `veio/`, em uma frase. Lido sob demanda, não em toda sessão.

A regra `indice-de-arquivos` exige uma linha, aqui ou em [testes-e-ferramentas.md](testes-e-ferramentas.md), para cada arquivo novo da raiz, de `lib/`, de `veio/` e do topo de `scripts/`, e acusa a linha que cita um arquivo que não existe mais. Estas duas tabelas usam `merge=union` no `.gitattributes`; por isso a mesma regra acusa duas linhas com a mesma primeira coluna.

| File | Role |
|------|------|
| `manifest.json` | Permissions and content script registration. |
| `content.js` | Injected into all pages; mines captions and selections and drives the overlay (skill `overlay`). |
| `overlay/overlay.js` + `overlay/overlay.css` | The in-page overlay: the floating button and the feedback pill, and the site-sem-suporte circle in a Shadow DOM (skill `overlay`). |
| `overlay/geometria-do-texto.js` | The geometry of the text the overlay marks: the text pieces of a `Range`, their boxes joined by line, the Palavra's boxes. |
| `background.js` | The service worker: saves Frases, the context menu, the toolbar badge, the day rollover. |
| `lib/nuvem-do-firestore.js` | The conversation with Firestore: the field codec, the cloud errors and the HTTP calls. Loaded before `lib/sincronizacao.js`. |
| `lib/sincronizacao.js` | Cloud sync of the Histórico. |
| `popup/popup.html/js/css` | The popup (skill `popup`). |
| `popup/popup-relato.js` + `popup/popup-relato.css` | Reportar in the popup header (hands `lib/relato-reportar.js` the tiles and the line warning): the relato box inside the popup, the relato that carries the state of the Mineração automática tiles and the line warning (POP-16, POP-17) and no capture, the seal with the number of saved relatos and the "N relatos guardados · Tentar agora" line. |
| `lib/ranking.js` | The group ranking of the level quiz. |
| `lib/atalhos.js` | The recorded shortcuts: storage, defaults and event matching. |
| `lib/chave-legada.js` | The old `pm-segredos` store of the OpenAI key (open, read, clear) and the old `pm_chave_openai` marks. Temporary: delete it, its `<script>` in `painel/painel.html` and the migration in `limparLegado` after 2027-03-01. |
| `lib/conferencia-da-chave-do-gemini.js` | Asks Google, with one light request that spends no credit, whether a Gemini key is valid before the card stores it (skill `configuracoes`). |
| `lib/chave-da-openai.js` | The extension's side of the OpenAI key: requests to the Conexão and the cached summary (skill `configuracoes`). |
| `conexao/perpetualminer.ankiaddon` | The Conexão com o Anki as the file the person downloads, built at the merge by `complemento/versao_no_merge.py`. |
| `bookreader/bookreader.html/js/css` | Minerar de uma foto (skill `minerar-foto`). |
| `bookreader/coluna-da-foto.js` | The column states and the list of read phrases of Minerar de uma foto. |
| `bookreader/leitura-do-gemini.js` | The request that reads the marked passages of a photo with Gemini. |
| `bookreader/abrir-o-painel.js` | Opens or focuses the Painel from Minerar de uma foto. |
| `bookreader/bookreader-relato.js` | Reportar in Minerar de uma foto: the button at the top opens the relato box; the relato says `minerar-foto` and, for each foto, only its state (`lida`, or `falhou` with the Voz code), type and size, never the file name or the image. |
| `veio/componentes-formulario.css` | The Veio form controls (`veio-campo`, `veio-select`, `veio-checkbox`, `veio-toggle`, `veio-segmentado`, `veio-busca`), cut from `veio/componentes.css` with their order kept. Every page that loads `componentes.css` loads it right after (`painel/painel.html`, `popup/popup.html`, `bookreader/bookreader.html`, `e2e/vitrine/vitrine.html`). |
| `veio/tokens.css`, `veio/tema.js`, `veio/componentes.css`, `veio/componentes.js` | The shared Veio identity: tokens, the chosen theme and the base components (`veio/README.md`, skill `veio-componentes`); `veio/` also holds the fonts and icons. |
| `lib/voz/catalogo.js`, `lib/voz/catalogo-configuracoes.js`, `lib/voz/catalogo-anki.js`, `lib/voz/catalogo-boas-vindas.js`, `lib/voz/catalogo-envio.js`, `lib/voz/catalogo-nivel.js`, `lib/voz/catalogo-relato.js` | The Voice catalog as data, the source of every screen text, split by area (`catalogo.js` keeps POP, MIN, SHL, GLB, PAI and FOT; CFG, BRG, ONB and ENV/ADD have their own file; `catalogo-nivel.js` extends the ONB and BRG entries and loads last). Every place that loads the catalog loads all of them, in that order. |
| `lib/voz/texto.js` | `textoDaVoz(id, valores)`: a catalog text by ID, with its templates filled. |
| `lib/idioma.js` | The one language detector and the Idioma helpers. |
| `lib/entrada-com-google.js` | `PerpetualMiner.EntradaComGoogle` — the conversation with Google and Firebase to sign in, in three steps: `prepararOPedido` (the nonce and the Google address), `pedirAoGoogle` (the window, and the tokens it brings back) and `trocarPelaSessao` (the Google profile and the Firebase session, as the person and the credentials); `entrar` runs the three, `foiCancelado(erro)` tells a closed window from a failure. Hands back the person and the credentials or throws; never touches the screen or the storage |
| `lib/contexto.js` | The Contexto as the screen says it: the Fonte's name, the day and how long ago. |
| `lib/filtro-das-frases.js` | What the Frases list shows: the Frases that pass every active filter, newest or oldest first. Pure, no screen. |
| `lib/contexto-do-site.js` | The Contexto of a mined caption, one rule per player; any other site is `web`. On the Netflix and the Prime Video it keeps the last Contexto read while the player controls were showing, for when they hide; the Prime Video tab title loses its leading "Prime Video: " too. |
| `lib/legenda-da-amazon.js` | The Prime Video caption reader: the direct selectors, then the position on screen, only inside the video box and, on the player that covers the page, only inside that player. |
| `lib/legenda-da-pagina.js` | The caption on screen of the active video: a site-to-reader table, the selector reader, the native track reader (the active cue of a `showing` `<track>`, which the browser draws outside the DOM) and the visual reader (only text inside the video's parent, the player container; a one-word text of up to 4 characters is a badge such as X's "GIF", not a caption, #1110). | It also says what was tried for the site-sem-suporte relato (`oQueFoiTentado`: a reader in the table, a `<track>`, how many visual candidates) and whether a `<track>` is `showing`.
| `lib/procura-da-legenda.js` | The search for a caption source on a page with a video (`docs/adr/0063-site-sem-suporte-pela-procura-nunca-pela-tabela-de-players.md`): it ends with no source after a mining attempt that found nothing or 60 s of the video playing with no caption read every 3 s; any caption found brings the normal button back, for good. `content.js` drives it and tells the overlay (`mostrarSemSuporte`). |
| `lib/conexao-anki.js` | The shared owner of `/health` and the connection state across Painel and popup. |
| `lib/conexao-na-tela.js` | The shared presentation of the Conexão in the first-connection strip, card and step. |
| `lib/configuracao.js` | The first-run setup: the steps of Boas-vindas and the "Configuração pela metade" reminder. |
| `lib/ajustes-de-envio.js` | The Ajustes de envio of each Idioma: defaults, stored shape and the save that refuses a stale version. |
| `lib/txt-de-frases.js` | The format of the Frases `.txt` (`[Contexto: …]`, the Palavras before ` : `): read a line, write a line. Pure, no screen. |
| `lib/mineracao.js` | Shared mining requests and selection context. |
| `lib/mineracao-do-dia.js` | The Mineração automática's day: the pure rules and channel names, and `criar`, which keeps the settings, the count and the limit under the `pm-dia` Web Lock and publishes the state and the badge. |
| `lib/frase-nova-na-nuvem.js` | Sends a new Frase to the Nuvem only if its id is still free there. When another computer already used the id (both mined in the same millisecond), the Frase of this computer takes a new id, at once or when the Painel opens. `nascimento`, a random number each new Frase gets, tells whether two Frases with one id are the same; two older Frases, both without it, count as the same one. |
| `lib/maior-id.js` | The highest id this computer has used (`pm_maior_id`), so a new Frase never takes the id of a deleted one when the clock goes back; on first use it also counts the deleted ids the computer and the Conta know and the cut of a pending Apagar tudo, and Apagar tudo raises it past the confirmation time and every deleted id. |
| `lib/historico.js` | The one owner of the writes of `frases`, under the `pm-historico` Web Lock. |
| `lib/apagar-frases-pendente.js`, `lib/envio-gravado.js` | A pending Apagar tudo that resends itself; the writer of `pm_envio`. |
| `lib/pedido-ao-anki.js` | The only way the extension asks the Conexão com o Anki: one builder per request. |
| `lib/voz-do-google.js` | `VozDoGoogle.falar`: the extension asks Google's speech service directly (same service and accent rule as the Conexão's `voz.py`, one piece of up to 100 letters). The level quiz of the Boas-vindas uses it when the Conexão cannot answer (off, old or not paired), so the question is spoken without the Anki. |
| `lib/pareamento.js` | This browser's Pareamento with the Conexão: the credential, the proof and the signatures. |
| `lib/abridor.js` | The Conexão's opener seen from the extension (Native Messaging). |
| `lib/abrir-o-anki.js` | Opening the Anki on the person's click, and the opener's own repair. |
| `abridor/ponte.html` | The empty page the Painel keeps in a hidden frame for `lib/abridor.js`. |
| `lib/vocabulario-da-mineracao.js` | The last Vocabulário reading the Mineração automática uses; it has no expiry. |
| `lib/palavras-frequentes-en.js`, `lib/palavras-frequentes-ru.js` | The frequent English and Russian words the Iniciante's Mineração automática accepts as the new word (data only); where they come from: [palavras-frequentes.md](../palavras-frequentes.md). |
| `lib/palavras-frequentes.js` | Asks whether a word is on the frequent list of an Idioma. |
| `lib/palavra-automatica.js` | The choice of the Termo for the Mineração automática and for saving a Frase, as a pure function. |
| `lib/palavra-em-duvida.js` | When the Mineração automática is in doubt and may ask the AI, how the Termos the AI answers join the loose words, and the one table of which type of Termo each Nível accepts as the new thing (`TIPOS_POR_NIVEL`), as pure functions. |
| `lib/palavras-gramaticais.js` | The grammar words (English and Russian) that count as known in the Mineração automática. |
| `lib/termos-da-linha.js` | Asks the Conexão for the Termos of a caption line, with a deadline, the answer checked and kept by the text of the line. |
| `lib/mineracao-automatica-decisao.js` | The Mineração automática's decision, through ports. |
| `lib/mineracao-automatica.js` | The Mineração automática seen from a page: state, save and the daily-limit field. |
| `lib/mineracao-automatica-na-pagina.js` | The Mineração automática seen from the page, loaded before `content.js`: waits for the caption to stop, sends the candidate, draws the badge and the notice. |
| `lib/arquivos-da-extensao.js` | The files the extension uses at run time, found from `manifest.json`. |
| `lib/ankiweb.js` | The code of the Conexão's AnkiWeb page and its download link. |
| `lib/quiz-de-nivel.js`, `lib/festa-do-quiz.js`, `lib/som-do-quiz.js` | The level quiz of Boas-vindas, its celebration and its sound. |
| `lib/auto-recarregar.js` | Reloads an unpacked extension when its files change. |
| `lib/relato-filtro.js` | The filter of the free text of a relato (Reportar bug): takes out (does not mask) addresses, e-mails, paths, keys and long runs, and cuts at 2,000 characters. |
| `lib/relato-anexos.js` | The images a person attaches to a relato (Anexar imagem, paste, drop): which files may enter (PNG, JPEG or WebP, 5 MB each, 3 per relato, the Worker's limits) and the filter of the list that goes in the private part. |
| `lib/relato-montagem.js` | The closed list of what a relato carries on its own (public part) and the one place that knows it; copies field by field, never a whole stored object (ADR 0061). |
| `lib/relato-do-video.js` | What a relato made on the video carries (content script side): the clean address (no `?`/`#`, only the video id of known players), the caption's shape (tags, classes, attribute names, no text), time, Frase; the public/private parts `RelatoMontagem` then filters. |
| `lib/relato-da-frase.js` | What a relato made from a Frase of the Painel's list carries (the bug among the card's actions, `frase-da-lista`): public, only list values and a count (Fonte, Idioma, `auto`/`termo`, state, how many Termos); private, the Frase with its Palavras and Contexto. `RelatoMontagem` then filters both. |
| `lib/relato-gravado.js` | The installation identifier (random, created once, never tied to the account) and the one-time consent of the relato, in the local storage. |
| `lib/log-recente.js` | Pure core of the recent log: the ring of the last 20 errors (same error adds to `vezes`, the 21st different one drops the oldest, short id like `e-7f3a`), the trail of the last 30 steps, and how an `error`/`unhandledrejection` event becomes an entry (file and line of the package only). |
| `lib/log-recente-gravado.js` | Reads and sums the ring and the trail in the local storage (`pm_log_erros`, `pm_log_trilha`) under the Web Lock `pm-log-recente`; writing never throws. |
| `lib/log-recente-do-contexto.js` | One per context (service worker, Painel, popup, Minerar de uma foto, content script): listens to `error` and `unhandledrejection`, batches entries and writes once after a short wait; the content script sends the batch to the service worker (`LOG_RECENTE`) and keeps only errors whose stack points to the extension's files. |
| `lib/relato-do-log.js` | Turns the ring and the trail into the relato's parts: public (ring without the message, trail, id of the last error) and private (the messages, through the filter). |
| `lib/relato-envio.js` | The client of the relato Worker: the address as a constant (provisional domain), `POST /relatos`, and each answer of the contract read into a result. |
| `lib/relato-captura.js` | The screen capture of a relato (ADR 0064): the service worker answers `RELATO_CAPTURAR_TELA` only to an extension page that is the top frame of the active tab or to the content script of the player in any frame of the active tab (never the popup, a background tab, or an extension page framed in a site), captures the visible tab and makes it a JPEG under 1.5 MB (quality first, then width). An extension page gets the image; the content script never does: the service worker keeps it in the drawer (`criarAGaveta`, `chrome.storage.session`, by tab, which content scripts cannot read) and `background.js` `relatarDoVideo` takes it out to put in `privado.captura`. The page asks before the box opens and, on failure, gets nothing and marks `CAPTURAR_TELA falhou` in the trail. `umPedidoPorVez` is the one-at-a-time lock of the Reportar entries (`lib/relato-reportar.js` and the video's `content.js`). |
| `lib/relato-guardado.js` | The text of the notice of a relato that stayed in the queue: "Relato guardado…" (internet), or "Limite de relatos atingido…" with the time the queue waits until when the Worker answered 429 (with "amanhã", or the date, when that time is not today in the person's clock). `lib/relato-aviso.js` calls it. |
| `lib/relato-aviso.js` | The one table from the outcome of a relato to its notice (`enviado` with “Ver” when there is a public issue, `emRevisao` as “Relato enviado”, `guardado` through `lib/relato-guardado.js`, anything else “Não deu para enviar agora”). The toast of the three screens and the pill of the video read it, from the service worker's `{ ok, desfecho }` answer. |
| `lib/relato-reportar.js` | Reportar's whole sequence, on the page side, in one module: the one-at-a-time lock, the capture (when the screen asks), the consent, the box, the body (installation, environment, storage, trail, what the screen sees and its sources), the message `RELATO_ENVIAR` to the service worker and the notice, plus the count of saved relatos and Tentar agora. The popup, the Painel and Minerar de uma foto each hand it only what only they see (`tela`, `por`, `codigo`, `campos`, `fontes`, `captura`). |
| `lib/relato-fila.js` | The queue of saved relatos (`pm_relatos_guardados`, up to 20, oldest out): every relato goes through it; it leaves on its own when the internet is back (the `pm-relatos-guardados` alarm, browser start, the panel's "Tentar agora"), a 4xx that is not 429 drops it, a 429 waits its `tentarDepoisDe` (and the answer of the relato that met it carries `esperarAte`). Runs in the service worker. |
| `veio/reportar-no-aviso.js` | The Reportar inside every error notice (`role=alert`) that `Veio.montarAviso` builds, and `Veio.botaoDeReportar` for the error lines that are not a notice (the Envio's failed card and Baralho); the screen that hosts the relato box turns it on with `Veio.reportarNosAvisos`, and the click carries the Voz code of the notice's text (`codigoDoTexto`). |
| `veio/caixinha-de-relato.js` + `veio/caixinha-de-relato.css` | The relato box as a Veio component: one optional field, the attached images (button, paste and drop, a thumbnail with an x each, a short warning for what does not enter), one Enviar button, the one-time consent line, Ctrl+Enter and Esc (the key is never written); the CSS also colors the Reportar of an error notice. |
