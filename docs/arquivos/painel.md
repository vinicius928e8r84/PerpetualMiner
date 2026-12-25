# Arquivos do painel

O papel de cada arquivo de `painel/`, em uma frase, com a skill do assunto. Lido sob demanda, não em toda sessão.

A regra `indice-de-arquivos` exige uma linha, aqui ou nas outras tabelas de `docs/arquivos/`, para cada arquivo novo de `painel/`.

| File | Role |
|------|------|
| `painel/painel.html/js/css` | The Painel page: the Frases list, Google sign-in and sync (skill `painel-frases`). |
| `painel/esqueleto-modais.js` | The markup of the five modals of the Painel, built with `Veio.elemento` before `painel/painel-shell.js`; no logic (`testes/test_painel_modais.js` keeps the tree equal). |
| `painel/esqueleto-anki.js` | The markup of the Conexão com o Anki area (header, connection strips, first-time panel, the four tabs), built with `Veio.elemento` and appended to `.shell-conteudo` after the Frases area and before `painel/esqueleto-configuracoes.js`; no logic (`testes/test_painel_modais.js` and `testes/test_retrato_do_painel.js` keep the tree equal). |
| `painel/esqueleto-configuracoes.js` | The markup of the Configurações area (the seven cards `cfg-conta` … `cfg-perigo`), built with `Veio.elemento` and appended to `.shell-conteudo` before `painel/painel-shell.js`; no logic (`testes/test_painel_modais.js` and `testes/test_retrato_do_painel.js` keep the tree equal). |
| `painel/esqueleto-frases.js` | The markup of the Frases area (the Minerar frases menu, the reminder, the filters, the selection bar, the list and the pagination), built with `Veio.elemento` and prepended to `.shell-conteudo` before `painel/painel-shell.js`; no logic (`testes/test_painel_modais.js` keeps the tree equal). |
| `painel/painel-shell.js` | The "Ilhas" shell: one page, one area per address, the sidebar indicators. |
| `painel/painel-conta.js` | The Conta in the Painel: the Conta & sync card and the sidebar chip (skill `configuracoes`). |
| `painel/painel-relato.js` + `painel/painel-relato.css` | Reportar bug in the Painel: the fixed item at the foot of the sidebar, the relato box, the notice after sending (Relato enviado / Relato guardado / Não deu para enviar agora), the seal with the number of saved relatos on the item and the "N relatos guardados · Tentar agora" strip at the top of the content. |
| `painel/painel-atalhos.js` | The shortcut recorder, used in Configurações and in a step of Boas-vindas (skill `configuracoes`). |
| `painel/painel-boas-vindas.js`, `painel/painel-boas-vindas-minerar.js`, `painel/painel-boas-vindas-nivel.js`, `painel/painel-boas-vindas-quiz.js`, `painel/painel-boas-vindas-festa.js`, `painel/painel-boas-vindas-placar.js`, `painel/painel-boas-vindas-envio.js`, `painel/painel-quiz.css`, `painel/painel-quiz-jogo.css` | The Boas-vindas page, one step per card, with the level quiz and the first Envio (skill `boas-vindas`). `painel-boas-vindas-placar.js` is the quiz scoreboard (crystal trail, streak, points) and `painel-quiz-jogo.css` is the game layer of the quiz (#1168): entrances, streak heat, shake, achievements and the result numbers. |
| `painel/painel-boas-vindas-relato.js` | Reportar bug in the Boas-vindas: the item with a phrase at the foot of the step list (“Travou num passo? Conte aqui.”); the relato says `boas-vindas/passo-N` and, when the step on screen shows a failure (`role=alert`) or a wait (`aria-busy`, the Envio going), `falhou`/`esperando` with the Voz code of that notice. |
| `painel/painel-boas-vindas-ranking.js` | The ranking under the quiz result. |
| `painel/painel-chave.js` | The Chave do Gemini card (skill `configuracoes`). |
| `painel/painel-ia.js`, `painel/painel-ia-chatgpt.js`, `painel/painel-ia-modelo.js/css`, `painel/painel-ia-estado.js` | The IA dos cartões card: the OpenAI key column, the ChatGPT sign-in column and the model choice (skill `configuracoes`). |
| `painel/painel-minerar-frases.js` | The Minerar frases menu and modal of the Frases area (skill `painel-frases`). |
| `painel/painel-frases-lista.js` | The one owner of the Frases list state: the Frases, the selection, the Palavras, the criterion and the page, with the operations on them (delete, mark as Enviada, edit text, Palavras and Contexto, select, filter) and a change notice (`assinar`). It writes only through `lib/historico.js` and has no DOM (`testes/test_lista_de_frases.js`). `painel/painel.js` makes it and hands it to the files below. |
| `painel/painel-frases-cartao.js` | The card of one Frase in the list: the drawing, the Palavra (word click, chip, new group) and the in-place text edit. It reads the list and asks it to change through `FrasesCartao.iniciar({ lista })`. The count of the last Palavra group is `Mineracao.palavrasAposMarcar` (`testes/test_marcar_palavra.js`). |
| `painel/painel-frases-acoes.js` | What the Frases list does to Frases: delete one or the selection (PAI-12…15), delete everything (Configurações › Zona de perigo, with the OpenAI key), and edit the Contexto of one or many (PAI-20…22). It asks the list to change through `FrasesAcoes.iniciar({ lista, … })` and reads the cloud from `FrasesNuvem`. |
| `painel/painel-frases-nuvem.js` | The Frases area's link with the cloud: the session, the sync state shown in Configurações › Conta, the load from the computer or the cloud, the first upload and the OpenAI key sync (skill `painel-frases`). |
| `painel/painel-frases-selecao.js` | The selection of the Frases list and its contextual bar: the page checkbox, Selecionar todas, Desmarcar, the count, and the bulk edit and delete buttons (skill `painel-frases`). |
| `painel/painel-frases-filtros.js` | The Frases list filters (fonte, idioma, ordem, Ocultar, busca) and hand the criterion to the list, which passes it to `lib/filtro-das-frases.js` (skill `painel-frases`). |
| `painel/painel-anki.css` | The Conexão com o Anki area's rules (`.anki-*`, `.ajustes-*`, `#anki-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel.css`. |
| `painel/painel-primeira-conexao.css` | The first-connection rules (`.pc-*`, `.apv-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel-anki.css`. |
| `painel/painel-configuracoes.css` | The Configurações rules (`.cfg-*`, `.ia-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel.css`, before `painel/painel-anki.css`. |
| `painel/painel-frases.css` | The Frases rules (`.frases-*`, `.frase-*`, `.minerar-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel.css`, before `painel/painel-anki.css`. |
| `painel/painel-envio.css` | The Envio rules (`.envio-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel.css`, before `painel/painel-anki.css`. |
| `painel/painel-boas-vindas.css` | The Boas-vindas rules (`.bv-*`), cut from `painel/painel.css` with their order kept. It loads right after `painel/painel.css`, before `painel/painel-anki.css`. |
| `painel/painel-perigo.js` | The Zona de perigo card and the Apagar tudo confirmation (skill `configuracoes`). |
| `painel/painel-abrir-anki.js` | The Conexão com o Anki card of Configurações: open the Anki with the computer, and the Perfil do Anki (skill `configuracoes`). |
| `painel/painel-anki.js` | The Custos tab and the area's first-connection strip (skill `painel-anki`). |
| `painel/painel-anki-envios.js` | The Envio list and detail of the Custos tab, cut out of `painel/painel-anki.js` (skill `painel-anki`). |
| `painel/painel-anki-primeira-conexao.js`, `painel/painel-anki-primeira-conexao-estado.js` | The first-connection card over the tabs and its phase machine. |
| `painel/painel-conversa-com-o-abridor.js` | The talk with the opener: its pure machine and the effect runner (permission, check, "agora não"), the opener injected. |
| `painel/painel-conexao-passos.js`, `painel/painel-conexao-passos-pecas.js`, `painel/painel-conexao-arraste.css`, `painel/painel-conexao-passos-estado.js` | The steps to put the Conexão in the Anki, shared by Boas-vindas and the first-connection card. |
| `painel/painel-comeco-anki.js` | The Anki conversation of the new start (not loaded by any page yet): `ComecoDoAnki.montar(lugar, { conectar, aoLigar, aoDeixarParaDepois })`, where `conectar` is a swappable piece. |
| `painel/painel-comeco-anki-estado.js` | Which moment, texts and buttons the Anki conversation of the new start shows, and what each failure of the connect piece says; no DOM (`testes/test_comeco_anki.js`). |
| `painel/painel-comeco-anki-reabrir.js` | Loaded after `painel-comeco-anki-estado.js` and before `painel-comeco-anki.js`, it replaces the wait screen right after the download: open the file first, then close and reopen the Anki if it was open (on a Mac, always: there the Anki installs the file after loading the add-ons) (`testes/test_comeco_reabrir.js`). No page loads it yet. |
| `painel/painel-comeco-anki-codigo.js` | The connect piece of today for the Anki conversation of the new start: the 7-character code (ADR 0011). |
| `painel/painel-comeco-anki.css` | The layout of the Anki conversation of the new start. |
| `painel/painel-anki-plano.js` | The Custos pieces that need no DOM: the ChatGPT plan card, the sums and the period. |
| `painel/painel-anki-continuar.js` | The Continuar envio of the Custos detail. |
| `painel/painel-anki-baralhos.js` | The Baralhos e termos and Vocabulário tabs. |
| `painel/painel-anki-vocabulario.js` | The Vocabulário tab, cut out of `painel/painel-anki-baralhos.js` (skill `painel-anki`). |
| `painel/painel-ajustes.js` | The Ajustes de envio tab, one card per Idioma. |
| `painel/painel-anki-estilo.js`, `painel/painel-anki-previa.js`, `painel/painel-anki-tipo-proprio.js`, `painel/painel-previa.css` | The Estilo do cartão of Ajustes de envio: Nível, preview and own note type. |
| `painel/painel-envio.js`, `painel/painel-envio-estado.js` | The Envio ao Anki modal and the state machines that follow an Envio. |
| `painel/painel-remessa.js` | The Remessa: the batch of Envios of one Enviar ao Anki. No screen; it owns `pm_envio`, the phase, the one `/jobs/list` read every 2 s shared by its `EnvioAcompanhado`, and hands the modal, the summary and the cards a photo. |
| `painel/painel-envio-anki-fechado.js` | Enviar ao Anki with the Anki closed. |
| `painel/painel-envio-cartao.js` | An Envio's card in the modal. |
| `painel/painel-envio-resumo.js` | The Envio's summary: when to open it, how it is written and what each answer does. |
| `painel/painel-envio-pedido.js` | What a card asks of the person, as a function of one Envio of the photo: Continuar envio (the Anki closed), the plan's limit, the monthly cap, the profile, Tentar de novo. |
| `painel/painel-remessa-espera.js` | What the Remessa remembers per Envio about what it asked: the key chosen, the Anki being opened and why it did not open, the profile being opened. Part of the Remessa's photo. |
| `painel/painel-teto.js`, `painel/painel-teto.css` | The monthly cap: the warning, the Custos card and the Envio band. |
| `painel/painel-conexao-versao.js`, `painel/painel-conexao-versao-estado.js` | The notices at the top of the Painel: the Conexão version and the Pareamento. |
| `painel/painel-lembrete.js` | The "Configuração pela metade" strip at the top of Frases (skill `boas-vindas`). |
