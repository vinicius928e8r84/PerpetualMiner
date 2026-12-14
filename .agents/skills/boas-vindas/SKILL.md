---
name: boas-vindas
description: "Use when changing or reviewing the Boas-vindas (`painel/painel-boas-vindas.js`) or the “Configuração pela metade” reminder (`lib/configuracao.js`, `painel/painel-lembrete.js`). Reviewers: open it when the PR touches that surface. It holds the architecture notes moved out of CLAUDE.md for it (what it shows, the IDs it implements, its storage and its tests)."
---

# Boas-vindas and Configuração pela metade

Notes from the old `CLAUDE.md` § Architecture. Decisions: `docs/adr/`; files: `docs/arquivos/`.

### Boas-vindas (`painel-boas-vindas.js`, variant C, `docs/adr/0007-as-telas-do-redesign.md`)

`chrome.runtime.onInstalled` with `reason === 'install'` writes `pm_boas_vindas` (the setup has started) and opens a
tab at `painel/painel.html#boas-vindas` (an update does neither; the context menu is created as always). `#boas-vindas` is a page of the panel without the sidebar: the shell
hides `.shell` and shows `#boas-vindas`. Addresses: `#boas-vindas` (the opening: ONB-01, the 9 steps with “opcional”,
Pular a configuração → `#frases` · Começar), `#boas-vindas/minerar|atalho|conta|anki|ia|automatica|nivel|chave|envio` and
`#boas-vindas/pronto` (Tudo pronto). Left, the list of the 11 items (`nav` named ONB-03.lista; every item a button,
the current one `aria-current="step"`), each with its mark: the number, the gold ✓ when done, dashed for “agora não”;
the item's name ends in “, feito” / “, agora não” for the screen reader. Right, the card: the overline (ONB-03), the
title (focused on each step change), the step and Voltar · Agora não (optional steps only, while not done) · Continuar.
The card is at least as tall as the list and its footer sits at the bottom, so the buttons stay in the same place on a
short step.

A step is done by its real state: a phrase in the stored history, `pm_atalho` recorded, an account
(`pm_user_info`, published only after persisting the private Firebase session in extension-origin IndexedDB; the reminder never reads bearer tokens), the Conexão com o Anki being on and paired with this browser (`ConexaoAnki`; `conexaoPareada` in `lib/configuracao.js`, the proven `conferir`; step 4 holds the pairing notice `#painel-pareamento` in its own card, `#bv4-pareamento`), the OpenAI key checked
(`pm_chave_openai`), a language of the
automatic mining on, the level of every language the mining has on saved (its Ajustes de envio, `versao` > 0), `geminiApiKey` saved, the first Cartão in Anki (`pm_boas_vindas.primeiroEnvio.chegou`). Done wins over “agora não”. Only “agora não” and whether the person reached
Abrir painel belong to the page, in `pm_boas_vindas`. `lib/configuracao.js` owns these rules and that key; the page
only adds each step's value and screen. “Continuar” on a required step moves on without marking it:
Tudo pronto says “falta”. Tudo pronto lists each step with its value when done (ONB-13: “1 frase”, “Alt+Q”, the
account's name, “ligada”, “salva” (the OpenAI key), “Inglês · Russo”, “Inglês: Intermediário · Russo: Iniciante” (the level of each language the mining has on), “salva” (the Gemini key)), “agora não” or “falta”; Abrir painel stores `concluida` and goes
to `#frases`.

Step 1: ONB-05 with the recorded caption shortcut in a `kbd` (none → GLB-02 “Sem atalho” and Definir atalho, which goes
to step 2 of this page), the static illustration of a marked caption (`escreverFrase` + `montarChipDaPalavra`, dark in
both themes, `aria-hidden`) and the popup's quick mining (`lib/mineracao.js`; success is silent,
POP-05; failure is POP-06 under the field, text kept). Step 2: ONB-06 and the same recorder as Configurações
(`GravadorDeAtalhos.montar(…, { prefixo: 'bv', lugar })`: `lugar` is what hides when the person leaves, which cancels
a recording): same storage, same refusal of a repeated shortcut. Nothing of the panel opens over the page: the Envio
summary waits and opens once the person enters one of `Shell.AREAS_DO_PAINEL`. Step 3 mounts the Conta & sync body
(`Conta.montarCartao`) shared with Configurações. Step 4 is `ONB-08.corpo` and the steps component of `painel-conexao-passos.js` (`PassosDaConexao`, the same one as the ONB-16 card, with the list above the step card and no Voltar · Continuar of its own; see “Conexão com o Anki” in the `painel-anki` skill), described in
[ADR 0008](../../../docs/adr/0008-instalar-e-consertar-a-conexao-sem-terminal.md). Step 5 (“Configurar a IA dos cartões”, optional, after the Conexão because the Conexão checks the key) mounts the IA dos cartões card with `CartaoDaIA.montar(…, { prefixo: 'bv' })` (see the `configuracoes` skill); step 6 shares
the popup's automatic-mining messages and daily-limit field through `lib/mineracao-automatica.js`, following
`pm_auto_miner_state_view`. Step 7 (“Escolher o nível do cartão”, ONB-20, #164, optional, after the mining because the mining says which languages are on) mounts, for each language on, the Estilo do cartão control of Ajustes de envio (`EstiloDoCartao.campo(lang, rascunho, { prefixo: 'bv', aoEscolher })`) with the Cartão preview of the level (`PreviaDoCartao`, see the `painel-anki` skill): choosing saves at once through `AjustesDeEnvio.salvar` (clicking the level that already comes marked saves it too, via `aoConfirmar`, #504, unless that level is already saved; only that language's `nivel`; a stale version is retried once on top of what the other tab saved), nothing is written on the way in. With no language on it says where to turn one on (Ligar a mineração automática → step 6); “Mais estilos em Ajustes de envio” (→ `#anki/ajustes`) closes the step, because the onboarding only asks the level. Under each language's control, **Não sei meu nível, quero descobrir** (ONB-21, #170) opens the level quiz in its place (`painel-boas-vindas-quiz.js`; the rule and the questions, as data and without a screen, are `lib/quiz-de-nivel.js`): the Russian alphabet question first, 2 questions about the person, then 3 to 6 of 4 choices plus “Não sei” (audio, caption, verse) under the two-gate rule (Intermediário = the 2 caption ones, Avançado = also the 2 verse ones, listening never changes the level); the next question enters by itself after ~1 s, the audio is spoken by the Conexão (`PedidoAoAnki.falarAFrase`, `POST /voz/falar`, the Frase accent of Ajustes de envio); when the Conexão cannot answer (off, old, not paired) `VozDoGoogle.falar` (`lib/voz-do-google.js`) asks Google's speech service directly, so the quiz needs no Anki, and only when that fails too the notice says the audio did not play (ONB-21.semAudio). The Cartão preview, by contrast, is drawn by the Anki itself and still waits for the Conexão (BRG-43.semConexao), “Não sei” pauses the streak and a wrong guess zeroes it. The result (ONB-22) is `EstiloDoCartao.campo` (`prefixo: 'bvq'`, nothing saved on choosing) with the suggested level and its preview; **Usar este estilo** saves through the same `guardarONivel`. Tests: `boas-vindas-quiz.spec.js` (one per path, the clock stopped) and `testes/test_quiz_de_nivel.js`; visual proposals (`test.fixme`): `boas-vindas-quiz-visual.spec.js`. The celebration (#171, `lib/festa-do-quiz.js` + `lib/som-do-quiz.js` + `painel-boas-vindas-festa.js`, test `boas-vindas-quiz-festa.spec.js` and `testes/test_festa_do_quiz.js`): each hit gives a short sound (WebAudio; the note climbs one step per hit in a row), a hop, confetti, “+10/+20…” and the scoreboard “Pontos: N”, all growing with the streak up to a cap; a wrong guess shows the right answer with no sound and no confetti; “Não sei” plays a low neutral tone. The sound button (“Som”, `aria-pressed`) is on every screen of the quiz, and nothing plays before the first touch. The result opens with the Revelação: three doors fill one by one up to the level (drumroll), then a chord and the big confetti, and only then the summary and the rest. With reduced motion only the color changes (no confetti, no “+10”, doors already at the level). The new times and curves are the Veio motion tokens (`--veio-mov-*`, `--veio-curva-*`). Under the summary comes the group ranking (#172, ONB-24, `lib/ranking.js` + `painel-boas-vindas-ranking.js`; not for “Ainda não” in Russian, which took no quiz): with a Google account it shows “Você foi melhor que X% de quem fez o quiz” (the share of opted-in people below the score, the person excluded; none → “primeira pessoa”), the checkbox “Aparecer no ranking do grupo” (starts unchecked: checking writes `ranking/{idioma}_{uid}`, unchecking deletes it, and the box only changes when the cloud confirms), the list of who opted in and Chamar um amigo (copies the invite); without an account only the notice and nothing goes to Firestore. Decision: `docs/adr/0020-o-ranking-do-grupo-e-legivel-por-toda-conta.md`; rules: `docs/seguranca/ranking-do-grupo.rules`; tests `boas-vindas-quiz-ranking.spec.js` and `testes/test_ranking.js`. Step 8 mounts the Chave do Gemini card with `ChaveDoGemini.montar(…, { prefixo: 'bv' })`. Step 9 (“Enviar o primeiro cartão”, ONB-23, #173, required, last, `painel-boas-vindas-envio.js`) starts the Envio by itself on arrival with 1 Cartão (the latest mined Frase, else a test Frase of the language on, sent with `teste: true` so the note carries the tag `perpetualminer-teste`): “Enviando…”, then “Cartão enviado ao Anki” with the note's preview (`PreviaDoCartao.mostrarNota(guid)`, the `guid` from `state.cards`), the Baralho chip, Abrir no Anki (`POST /anki/browse`) and Concluir; on failure “Este cartão não foi”, the reason, Tentar de novo and Trocar a chave (→ step 5). The request is frozen in `pm_boas_vindas.primeiroEnvio.corpo` so repeating the step is the same Envio (nothing duplicated); `primeiroEnvio.chegou` marks the step. Step 1 is `painel-boas-vindas-minerar.js`. Details: [ADR 0007](../../../docs/adr/0007-as-telas-do-redesign.md).
The step-specific labels are the `ONB-*` entries of `lib/voz/catalogo*.js`, and the controls and visible states are in `painel/painel-boas-vindas*.js`.
The reminder (item 9) is below, in “Configuração pela metade”.

### Configuração pela metade (`lib/configuracao.js`, `painel-lembrete.js`, item 9 of the closed list)

While `pm_boas_vindas` exists (the install wrote it), `concluida` is false (Abrir painel in Tudo pronto was never
pressed) and `lembreteOculto` is not set, the popup shows the ONB-14 card above Abrir painel and Frases the ONB-15
strip above the avisos, each with the progress ring (`Veio.montarAnelDeProgresso`, drawing only; the number is in the
text). Someone who updated from a version without the Boas-vindas has no `pm_boas_vindas` and never sees it. The count
is the prototype's: steps done or answered “agora não”, of 9, the same the Boas-vindas marks. Both wait for the first
`/health` (it counts the Anki step; `Configuracao` follows `ConexaoAnki` itself, and `conectando` means not known yet), so the number never jumps on screen. **Continuar configuração** (the whole popup
card is the button) goes to `#boas-vindas/<first step still missing>`, or `#boas-vindas/pronto` when none is missing;
the popup focuses the panel tab already open, like Abrir painel. **Ocultar** is only in Frases: it writes
`lembreteOculto: true`, both places hide at once (through `chrome.storage.onChanged`) and focus goes to Minerar
frases. The e2e fixture removes `pm_boas_vindas` after the install, so every test starts without the reminder;
`test.use({ lembreteDaConfiguracao: true })` keeps it.
