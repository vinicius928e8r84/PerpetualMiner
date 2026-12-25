# The Envio's state machines (`painel-envio-estado.js`, `lib/envio-gravado.js`)

Three pure pieces, no screen, proven without a browser by `node testes/test_estado_do_envio.js`; on screen by `e2e/tests/painel-envio-estados.spec.js`. A fourth piece, beside them, follows one Envio (`EnvioAcompanhado`, last item).

- **What one Envio is now: `SituacaoDoEnvio.situacaoDoEnvio(envio, job, { desconhecido, ankiFechado, agora })`.** One state from a closed list, in
  this order of precedence: `criando` (the `POST /jobs` has no answer yet: the card says “Enviando o pedido”, ENV-24, with no “etapa N de 7”,
  never “Na fila”), `naoComecou` (`causa`: `ajustes`, `semResposta`, `erro`), `desconhecido` (#245), `apagado` (`lastError: frases_apagadas`: the
  Apagar tudo of another browser stopped it in the Conexão; ENV-24 and only **Esquecer**, never Tentar de novo), `concluido`, `emParte` and
  `naoConcluido` (with `motivo`, the `lastError`), `parado` (Anki closed, #151), `esperando` (`espera`: plan, cap, other profile, missing profile, the
  Anki after 5 min), `naFila`, `andando`. `painel-envio-cartao.js` only draws the state (`PedidoDoEnvio.de` is a `switch` on it); `painel-envio.js`
  asks it `terminou`, `retomavel` and `foraDoResumo`. A new state enters there, with its line in the test, not as one more `if` in the card.
- **Why an Envio did not conclude: `SituacaoDoEnvio.doCodigo(lastError)`.** One table for the card, the summary block and the Boas-vindas
  (`painel-boas-vindas-envio.js`): the sentence (`fala`; `noPainel` when the panel says it differently, `null` when it says nothing) and the help
  (`AJUDA`: Tentar de novo, Trocar a chave, Usar a chave, Gerenciar uso, and `escolherQuemPaga` for `chatgpt_signed_out`: the ChatGPT login
  ended, the Conexão never pays with the key on its own (`complemento/test_quem_paga.py`), so the card leads to the AI card instead of offering
  Tentar de novo). A code the Conexão starts sending gets its line there.
- **What the remessa is doing: `FaseDaRemessa.proxima(fase, evento)`.** `parada → criando → acompanhando → resumo → parada`; Apagar tudo takes any
  phase to `parada`; an event the phase does not accept changes nothing (`aceita`). Every request of the remessa (`POST /jobs`, `/jobs/retry`,
  `/jobs/list`) has `PRAZO_DO_PEDIDO_MS`: a Conexão that accepts and never answers ends in “Não começou” with Tentar de novo, and Enviar ao
  Anki keeps working.
- **What is stored: `EnvioGravado` (`lib/envio-gravado.js`).** The only writer of `pm_envio`, for the panel and the service worker:
  `proximo(gravado, evento)` over `acompanhar`, `esquecer`, `apagarTudo`, `confirmou`, each read and write inside the Web Lock `pm-envio`. `confirmou` reads again after the Conexão answered, so
  an Envio created while the Apagar tudo waited stays.
- **The batch: `Remessa.criar({ conversa, armazenamento, relogio, ajustes, conexao, doPainel })` (`painel-remessa.js`, no DOM).** Everything one Enviar ao Anki
  sends, one Envio per Idioma. It owns the batch, `pm_envio` (through `EnvioGravado`), the `FaseDaRemessa` phase and the one `/jobs/list` read every 2 s; the
  Anki's connection, the storage, the clock and the Painel's phrases come in as ports, so the tests give it a Conexão, a storage and a clock in memory
  (`testes/remessa_em_memoria.js`). `foto()` is what the screens read: the phase, each Envio with its `situacao`, `estado`, `desfecho` (`DesfechoDoEnvio`) and the
  reason a retry failed, the summary by Idioma and the facts the summary needs (`pronto`, `todosTerminaram`, `algumPendente`…). `aoMudar(ouvinte)` calls back with the photo and
  `MUDANCA.MUDOU`, `ABRIR` (show the progress) or `ENCERROU` (Apagar tudo: close the progress, drop the summary). The actions: `enviar(frases)`, `retomar()`,
  `tentarDeNovo(envio)` (creates again the Envio that did not start, resumes the one that ended), `usarAChave(envio)`, `esquecerOEnvio(envio)`, `esquecer()` (Apagar tudo), and for the modal
  and the summary `progressoAbriu`/`progressoFechou`, `resumir`, `fecharOResumo(lang)`. `painel-envio.js` only draws the photo; `painel-envio-resumo.js` and `painel-envio-cartao.js` receive the Remessa, never
  a bag of functions. Proven by `node testes/test_painel_envio_criar.js` and `node testes/test_painel_envio_acompanhar.js`.
- **One Envio followed: `EnvioAcompanhado.acompanhar({ jobId } | corpo)` (C3, [decision](../../../docs/adr/0009-o-envio-roda-na-conexao-com-um-dono-por-dado.md)).** What the
  screens of the Envio share, below the remessa: `criar()` (with the `corpo`: `POST /jobs`; an Envio the Conexão already had that ended
  `failed`/`partial` is retried before the first read; `{ ok }`, `{ apagado }`, `{ falha, semResposta, status }`), `tentarDeNovo()` (`POST /jobs/retry`; a second call before the answer is the same request;
  `{ ok }`, `{ apagado }` for `409 job_wiped`, `{ falha }` with the request and the cause), then a `POST /jobs/get` every 2 s until
  `terminou`, `aoMudar` called with `(situacao, state)` when the `SituacaoDoEnvio` changes, `aoNaoLer` when a read fails (it keeps
  reading), `largar()`. Its first user is the Custos tab's **Continuar envio**
  (`painel-anki-continuar.js`): the detail re-reads `/analytics/jobs` at each change without the loading look, so it goes Na fila → the stage
  → Concluído by itself. The second is the Boas-vindas' first Envio (`painel-boas-vindas-envio.js`): `criar` with the frozen request,
  a read every 1 s, `aoNaoLer` → the Conexão's reason. The Remessa sits on top of it too: each Envio with a `jobId` has its
  `EnvioAcompanhado` with `lerSozinho: false`, and its **Tentar de novo** and **Usar a minha chave** (`usarAChave()`: `POST /jobs/usar-a-chave`;
  `{ ok }`, `{ semChave }` for `409 openai_key_missing`, `{ falha }`) go through it. The Remessa reads all its Envios in one
  `/jobs/list` every 2 s and hands each one its job (`receber(job)`, `lido()` gives back the state and whether the Conexão knows it), so nothing reads `/jobs/get` there. Proven by `node testes/test_envio_acompanhado.js` and
  `node testes/test_envio_acompanhado_criar.js` (the `criar`),
  `e2e/tests/painel-anki-continuar.spec.js`, `e2e/tests/boas-vindas-envio.spec.js` and the modal's specs (`painel-envio-limite.spec.js`,
  `painel-envio-estados.spec.js`).

The Conexão's side of the same Envio is its own machine, `complemento/estado_do_envio.py` (the recorded state: `queued → running ⇄ esperando →
completed | partial | failed → queued`, and `apagado`, terminal; the stored format did not change: `esperando` is `running` with `waiting`, `apagado`
is `wiped`). Every writer goes through the gate `Fila.mudar`; a retry of an `apagado` Envio answers `409 job_wiped`, which the panel reads as "wiped" (the summary re-creates what did not enter, Custos drops Continuar envio, the Boas-vindas drops the frozen request). Proven by
`python3.9 complemento/test_estado_do_envio.py`.

Left as it was: the 7-segment bar still reads the Envio's `stage`, which the Conexão records per Cartão (the bar goes back to stage 2 on each
Cartão). Showing `n de total` Cartões changes the approved visual references, so it waits for the owner.
