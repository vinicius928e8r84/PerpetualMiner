# Configurar com a sua IA

At the top of **Ajustes de envio**, the card **Configurar com a sua IA** (#998, BRG-53) sets the Ajustes de envio through the person's own ChatGPT, Claude or other AI, with no AI of ours: **Copiar o prompt** puts on the clipboard a prompt that asks the AI to reply with one JSON block; the person pastes the reply in **Resposta da IA** and presses **Conferir a resposta**; the card lists **O que vai mudar** per Idioma (Baralho, Nível, Imagens, the two sotaques) and how many items of the reply were left out; **Aplicar** saves only that list, and the notice that follows has **Desfazer**, which brings back what was there. The reply is untrusted input: only known keys and values are read, nothing in it runs, and nothing is saved before Aplicar.

## Sub-features

- `prompt-copiar` Copiar o prompt writes the prompt (the keys `baralho`, `nivel`, `imagens`, `sotaque_da_palavra`, `sotaque_da_frase`, under `en`/`ru`, and the accepted values) to the clipboard and says `Prompt copiado`.
- `prompt-conferir` Conferir a resposta reads the first JSON object of the reply (a fenced block, or from the first `{` to the last `}`) and lists each change as `Inglês · Nível: Iniciante → Intermediário`; unknown keys and languages, values outside the options and a Nível that would take away the saved Frente (Produção is Iniciante only) are counted in `N itens da resposta ficaram de fora`. The Frente is never changed here.
- `prompt-sem-configuracao` a reply with no JSON object says `Não achei uma configuração nesta resposta…`; a reply that asks only for what is saved says `Nada a mudar…`; neither offers Aplicar.
- `prompt-aplicar` Aplicar saves the listed changes to `ankiBridgePresets` with the conferred `versao`; the Idioma cards below show the new values at once.
- `prompt-desfazer` Desfazer saves the previous values back (`Ajustes desfeitos`); it refuses an Idioma changed after the Aplicar and says so.
- `prompt-desatualizada` Ajustes changed after Conferir (another tab, the form below) are not overwritten: `Os ajustes de {idioma} mudaram depois da conferência. Nada foi aplicado.`

## How to get to it (user POV)

- Sidebar › **Conexão com o Anki** › **Ajustes de envio** (`painel/painel.html#anki/ajustes`), the first card, **Configurar com a sua IA** (closed by default; click it to open).

## Driving it with the Playwright e2e harness

Preconditions: `doctor.sh` green. No fake is involved: the card reads and writes `ankiBridgePresets` only.

- **Every sub-feature.** `drive.sh ajustes-prompt painel-ajustes-por-prompt.spec`. Observable: the clipboard (the spec grants `clipboard-read`), the `O que vai mudar` list items, the notices, and `ankiBridgePresets` with its `versao`. Evidence: `ajustes-por-prompt-conferida.png` and `ajustes-por-prompt-aplicada.json`.
- **The pure reading, without a browser.** `node testes/test_ajustes_por_prompt.js` (the prompt, the parsing, what is left out, `__proto__`, the bad Baralhos, the Frente kept, Aplicar, Desfazer and a stale version).

## Gotchas

- The visual references (`painel-ajustes-por-prompt-visual.spec.js`: the conferred list, and the notice with Desfazer) are `test.fixme` until the owner approves them.
- Not proven here: a real conversation with ChatGPT or Claude; the spec pastes a reply written by hand in the shape the prompt asks for.
