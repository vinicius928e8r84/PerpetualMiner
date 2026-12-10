# As palavras dos dois tweets, cada uma num ponto concreto do PerpetualMiner

Pesquisa do ticket #1056, do mapa #1035. Só pesquisa: nada foi implementado. Leituras (web e código) de **2026-12-10**; código de `origin/main` em `28ba6985`. Nenhum dado do dono foi usado. Só a ideia geral entra no produto: nada de mecânica, nome, texto ou aparência de jogo; cada ideia ganha um nome do `glossary.md` ou um nome novo em português (*proposta*).

## Resposta curta

- **Os tweets não definem nada:** são só as listas e a frase "learn new words. you can only ask for what you can imagine". As definições vêm da origem de cada termo.
- **25 das 26 palavras servem a um ponto concreto; meteor spike não se aplica** (pede um adversário). De edge guard e taunt cancel, o lado de ataque e o humor também não.
- **Já feito, com nome próprio:** graceful degradation (ADR 0014, 0062), liveness (o Envio "continua sozinho"), deadlock freedom e a Atomicidade do Histórico (o explorador), teching (Tentar de novo sem pagar de novo), shield grab (a ação dentro do aviso), vacuously true (as guardas de "pelo menos um").
- **Os buracos que mais rendem:** coyote time (o atalho logo depois da legenda sumir falha e, com botão lateral do mouse, volta a página); whiff punish (Cartão duplicado já pagou juiz e imagem, ADR 0014); progressive disclosure e information scent (a Boas-vindas mostra os 9 passos; a PR #1015 falhou nos 3 segundos); directional influence (o agente sem jeito de mudar o rumo no meio); hitstop (o primeiro Cartão e a retrospectiva sem "momento grande").
- **L-cancel** justifica uma decisão do dono: a técnica saiu da série porque abria demais a distância entre iniciante e avançado. **"No items, fox only…"** vira a regra dos benchmarks: tudo fixo, só o modelo muda.

## Os tweets e as fontes

| Tweet | Autor, data | Leitura |
|---|---|---|
| x.com/poteto/status/2128224903812006072 | @poteto, 2026-12-02, lista 1 | `x.com` pede login e o oEmbed oficial voltou vazio; lido por `api.fxtwitter.com` (espelho de terceiros) |
| x.com/johnbai/status/2129686570890670538 | @johnbai, 2026-12-06, lista 2, cita o primeiro | igual |

Fontes (todas lidas em 2026-12-10):

- **coyote time:** Maddy Thorson, "Celeste & Forgiveness", 2022-04-25, https://maddythorson.medium.com/celeste-forgiveness-31e4a40399f1 (lido pelo feed `medium.com/feed/@maddythorson`); o código publicado do jogo, `Source/Player/Player.cs` de https://github.com/NoelFB/Celeste.
- **hitstop:** Masahiro Sakurai, "Stop for Big Moments! [Design Specifics]" (https://www.youtube.com/watch?v=OdVkEOzdCPw, 2022-08-23) e "Eight Hit Stop Techniques" (https://www.youtube.com/watch?v=tycbMSjDDLg, 2022-12-09), pelo título e pela descrição; SmashWiki, "Hitlag".
- **impact frame:** Sakugabooru, wiki "impact frames", https://www.sakugabooru.com/wiki/show?title=impact_frames
- **perceived latency:** Jakob Nielsen, "Response Times: The 3 Important Limits", 1993, https://www.nngroup.com/articles/response-times-3-important-limits/
- **optimistic UI:** React, https://react.dev/reference/react/useOptimistic
- **graceful degradation:** MDN, https://developer.mozilla.org/en-US/docs/Glossary/Graceful_degradation
- **progressive disclosure:** Jakob Nielsen, 2006, https://www.nngroup.com/articles/progressive-disclosure/
- **information scent:** Raluca Budiu, NN/g, 2020 (da teoria de Pirolli e Card), https://www.nngroup.com/articles/information-scent/
- **liveness:** Lamport, "Proving the Correctness of Multiprocess Programs", 1977, https://lamport.azurewebsites.net/pubs/proving.pdf; Alpern e Schneider, "Defining Liveness", 1985, https://www.cs.cornell.edu/fbs/publications/defliveness.pdf
- **deadlock freedom:** W3C Web Locks API, seção 5.1, https://w3c.github.io/web-locks/
- **linearizability:** Herlihy e Wing, 1990, https://cs.brown.edu/~mph/HerlihyW90/p463-herlihy.pdf; Jepsen, https://jepsen.io/consistency/models/linearizable
- **vacuously true:** MDN, `Array.prototype.every`, https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/every
- **Melee:** SmashWiki (a comunidade é a origem dos termos), `https://www.ssbwiki.com/<página>`: Wavedash, Edgeguarding, L-canceling, SHFFL, Shield_grab, Chain_grab, Taunt_canceling, Directional_influence, Reflector_(Fox) ("Multi shine"), Meteor_smash, Edge ("Ledgetrapping"), Punish, Tech, "No_items,_Fox_only,_Final_Destination".

Em cada termo: **1** o que é, pela fonte; **2** a ideia geral; **3** onde se aplica, o que o produto já faz e o que falta; ou **4** não se aplica.

## Lista 1

**coyote time.** 1: "You can still jump for a short time after leaving a ledge" (Thorson); no código, `JumpGraceTime = 0.1f`. O irmão, "jump buffering", aceita o botão um pouco antes. 2: aceitar o pedido que chega um instante atrasado, porque a pessoa reagiu ao que viu e isso já mudou. 3: Minerar pelo overlay. `minerarLegenda` (`content.js`) lê só a legenda do instante; sem ela, MIN-04. O `mousedown` só toma o botão se há legenda (ADR 0032): com um botão lateral como atalho, apertar logo depois que a legenda sumiu **volta a página** e tira a pessoa do vídeo. A leitura a cada 3 s (`ProcuraDaLegenda.LEITURA_A_CADA_MS`) não guarda a última. **Falta:** guardar a última legenda e aceitar o atalho numa folga curta (o valor sai de teste), com o retorno na pílula. Nome: *Folga da legenda*.

**hitstop.** 1: no acerto, atacante e alvo congelam alguns quadros (SmashWiki, "Hitlag"); Sakurai: a ideia "can be applied to more than just hits". 2: parar um instante no sucesso, para ele pesar. 3: já há festa no acerto do quiz de nível (`lib/festa-do-quiz.js`, `painel/painel-boas-vindas-festa.js`, sem movimento com `prefers-reduced-motion`) e a marca dourada do overlay. **Falta:** o primeiro Cartão no Anki (hoje só a prévia, `mostrarPronto` em `painel/painel-boas-vindas-envio.js`) e a retrospectiva. Nome: *Momento do acerto*.

**impact frame.** 1: "Special frames drawn by animators that appear for a split second, often added to make an impact more pronounced" (Sakugabooru). 2: o lado visual do hitstop. 3: a marca do overlay já é isso (some em `FEEDBACK_SOME_EM_MS = 3500`, `overlay/overlay.js`). **Falta:** o mesmo do hitstop; os dois viram uma regra só.

**perceived latency.** 1: Nielsen: 0,1 s para parecer imediato, 1 s para não quebrar o pensamento, 10 s para manter a atenção; acima de 1 s, mostrar que trabalha; acima de 10 s, quanto falta e como interromper. 2: o que conta é a espera sentida. 3: Minerar diz MIN-12 sem resposta em 2,5 s (`content.js`); o Envio mostra a Etapa (ENV-07), "atualizado há…" (ENV-08) e "Pode fechar" (ENV-15). **Falta:** medir. Nada mede o atalho até a pílula nem a Boas-vindas até o primeiro Cartão, e a meta de "menos de 1 minuto" precisa desse relógio.

**optimistic UI.** 1: mostrar na hora o resultado, "even though the Action actually takes time to complete" (React). 2: não esperar confirmação do que quase sempre dá certo, e saber voltar. 3: Minerar pelo overlay é **honesto** de propósito (skill `overlay`, "Honest"); Apagar no Painel é **otimista**: tira da tela antes de `Historico.apagar` e da Nuvem (`painel/painel-frases-acoes.js`), e a falha na Nuvem vira PAI-15 com Tentar de novo. **Falta:** na spec do agente, dizer onde ele é otimista (ajuste desfazível) e onde é honesto (gastar, apagar). Nome: *Adiantar na tela*.

**graceful degradation.** 1: cair para uma experiência "not as good" que "still delivers essential content and functionality" (MDN). 2: quando uma peça falha, perder só a peça. 3: regra escrita: Cartão sem imagem vai, sem áudio não (ADR 0014); relato sem internet sai depois (ADR 0062); o Envio espera o limite do plano (ADR 0055); sem Conta, tudo local; site sem legenda (ADR 0063). **Falta:** na spec do Cartão barato, o que acontece quando o juiz ou o modelo barato cai.

**progressive disclosure.** 1: "Initially, show users only a few of the most important options. Offer a larger set of specialized options upon request" (Nielsen). 2: mostrar primeiro o pouco que todos usam. 3: os Ajustes de envio já fazem (cada Idioma fechado com resumo, `painel/painel-ajustes.js`); a Boas-vindas faz o contrário: a abertura mostra os 9 passos (ONB-01) e a lista de 11 itens fica à vista (skill `boas-vindas`). **Falta:** é o centro da spec do agente, o primeiro Cartão sem passo à vista. Nome: *Mostrar aos poucos*.

**information scent.** 1: a estimativa, pelo rótulo e pelo contexto antes do clique, de que o caminho leva ao que se quer (Budiu). 2: o nome diz, antes do clique, o que vem depois. 3: é o teste dos 3 segundos do mapa; "Configurar com a sua IA" (PR #1015) falhou nele. Já cuidam disso "Minerar legenda (Alt+S)" (MIN-07) e "Continuar configuração" indo ao passo que falta (ONB-14). **Falta:** a régua para os protótipos: mostrar só o rótulo e perguntar "o que acontece se clicar?". Nome: *Pista do nome*.

**liveness.** 1: "something must happen" (Lamport); "a 'good thing' happens" (Alpern e Schneider). 2: o trabalho chega ao fim ou diz por que parou. 3: o Envio é uma máquina de estados com uma porta (ADR 0053) e cada espera tem nome e saída (ENV-17, ENV-18, ENV-19, ENV-21); o relato tem alarme (ADR 0062); a virada do dia se repõe (ADR 0035). A ADR 0010 aceita o excesso: Envio de Frases apagadas que se retoma sozinho. **Falta:** a mesma regra para o agente que age sozinho. Nome: *Sempre anda*.

**deadlock freedom.** 1: ninguém fica esperando em roda; a Web Locks (5.1) aconselha "always acquire multiple locks in a strict order". 2: quem espera por outro nunca é esperado por ele. 3: as trancas da extensão (`pm-historico`, `pm-dia`, `pm-relatos-guardados`, `pm-instalacao`, `pm-chave-legado`, `pm-chave-cache`, `pm-listas-pendentes`) se aninham num caso só, sempre na mesma ordem: `pm-dia` (`minerarSeCouber`) e, dentro, `pm-historico` (`lib/mineracao-automatica-decisao.js` → `minerar` em `background.js`). O explorador procura "impasse" (skill `verificar-historico`; `testes/test_verificar_envio.js`). **Falta:** nada; o agente entra pelas mesmas portas. Nome: *Sem impasse* (já usado no explorador).

**linearizability.** 1: cada operação "takes effect instantaneously at some point between its invocation and its response" (Herlihy e Wing), na ordem do tempo real (Jepsen). 2: mexer ao mesmo tempo dá o resultado de um de cada vez, na ordem em que foi feito. 3: a **Atomicidade do Histórico** é a irmã mais fraca (qualquer ordem em série, sem o tempo real: serializável) e está provada pelo explorador; o texto do Cartão é gravado inteiro ou nada (ADR 0049). **Falta:** a Nuvem junta cópias (`lib/sincronizacao.js`) e uma Frase apagada "pode voltar" (PAI-15); para um agente que edita de vários lugares, a spec diz qual garantia vale.

**vacuously true.** 1: `every` num array vazio é `true`: "vacuously true that all elements of the empty set satisfy any given condition" (MDN). 2: "tudo pronto" sobre nada é verdade lógica e mentira para a pessoa. 3: o código já se guarda: `length > 0 && … every` (`lib/configuracao.js`), `bool(…) and all(…)` (`complemento/fila_do_envio.py`), `some && every` (`painel/painel-remessa.js`), saída antes no selo (`lib/mineracao-do-dia.js`). **Falta:** a mesma guarda no tutor e na retrospectiva ("semana perfeita" com zero Cartões); nenhuma regra em `scripts/regras/` vê isso. Nome: *Pronto de nada*.

## Lista 2 (comunidade de Super Smash Bros. Melee)

**wavedash.** 1: um "physics engine exploit" que o jogo de alto nível "effectively requires" (SmashWiki). 2: um caminho rápido escondido que vira obrigatório. 3: o atalho é o caminho rápido de Minerar, e não é escondido (passo 2 da Boas-vindas, rótulo do botão). **Falta:** só a regra para o agente: nada dele depende de truque a descobrir.

**edge guard.** 1: impedir que o adversário fora do palco volte (SmashWiki). 2: a borda decide; aqui, vigiá-la **a favor** da pessoa (o lado de ataque **não se aplica**). 3: "Configuração pela metade" leva ao passo que falta (ONB-14, ONB-15); o Envio parado tem "Continuar envio" (ENV-13). **Falta:** as bordas sem vigia (quem minera e nunca envia); dado para o tutor (#1048).

**L-cancel.** 1: apertar o escudo antes de pousar corta a espera; saiu dos jogos seguintes porque Sakurai achou que abria demais "the gap between beginner players and advanced players" (SmashWiki). 2: cortar a espera depois da ação; o produto faz pelo iniciante o que só o avançado faria à mão. 3: Minerar de novo na hora e "Pode fechar" (ENV-15) já cortam a espera; a outra metade é a decisão do mapa "quem não usa IA nenhuma tem uma experiência tão boa quanto". **Falta:** citar essa razão na spec do agente.

**SHFFL.** 1: a combinação que é "the quickest and least laggy way" de pular e atacar, a primeira que se ensina (SmashWiki). 2: o gesto mais usado é o mais rápido e o primeiro ensinado. 3: Minerar pelo atalho, ensinado no passo 1 (ONB-05). **Falta:** o relógio de perceived latency.

**shield grab.** 1: agarrar direto do escudo, sem a demora de largá-lo (SmashWiki). 2: da espera direto para a ação útil. 3: o aviso traz a ação: "Abrir o Anki sozinho" (ENV-16), "Abrir {perfil}" (ENV-17), "Usar a minha chave" (ADR 0055), Reportar na falha do overlay. **Falta:** nada; regra para os avisos do agente. Nome: *Ação no aviso*.

**chain grab.** 1: agarrões e arremessos em série que a vítima "cannot escape" (SmashWiki). 2: um laço sem saída, a evitar. 3: as esperas têm saída: Tentar de novo ou Usar a minha chave (ADR 0055), ENV-09 com o Consertar sozinho, "Tentar agora" no relato (ADR 0062). **Falta:** o "consertar" do agente não repete sem fim: para, diz o que viu, oferece a saída. Nome: *Laço sem saída*.

**taunt cancel.** 1: cortar a provocação escorregando da plataforma, por "mindgames or for humorous purposes" (SmashWiki). 2: animação nenhuma prende a pessoa. 3: no overlay, um retorno troca o anterior e Esc fecha a falha; o quiz respeita `prefers-reduced-motion`. **Falta:** pular o momento do acerto e a retrospectiva. O humor **não se aplica**.

**directional influence.** 1: o atingido pode "alter, but not completely change" a trajetória (SmashWiki). 2: mesmo com o sistema agindo, a pessoa muda o rumo no meio. 3: no Envio, trocar quem paga, abrir o perfil, Tentar de novo; na Mineração automática, o limite e o Nível. **Falta:** a regra do agente que age sozinho: "revisável e desfazível" fala do depois; isto é o durante, ver o que vem e mudar o rumo sem desfazer tudo. Nome: *Mão no rumo*.

**multishine.** 1: a mesma ação "in rapid succession", repetível "indefinitely" (SmashWiki). 2: repetir rápido sem perder nada. 3: Minerar em sequência passa por `pm-historico`, e o explorador prova que nada se perde nem duplica (cenário `legenda-e-painel`). **Falta:** nada.

**meteor spike.** 1: golpe para baixo que tira a vida de quem tenta voltar, "at an especially low damage" (SmashWiki, "Meteor smash"). 2: golpe pequeno e decisivo contra alguém. 4: **não se aplica**: o produto não tem adversário; a versão a favor já está em edge guard.

**ledge trap.** 1: cobrir de antemão as seis saídas de quem está na borda (SmashWiki, "Edge"). 2: com poucas saídas conhecidas, preparar todas. 3: a Boas-vindas espera o primeiro `/health` para o número não pular. **Falta:** antes de Enviar ao Anki, a Conexão desligada e o perfil errado só aparecem depois do clique (ENV-01, ENV-16, ENV-17); detalhe de tela, fora do mapa.

**whiff punish.** 1: atacar quem "missed an attack with high ending lag" (SmashWiki, "Punish"; não há página própria). 2: no produto, o contrário: errar custa pouco. 3: errar o atalho só dá MIN-04 (salvo o mouse, em coyote time); Apagar pede confirmação (PAI-12). Mas um Cartão que termina duplicado "has already paid for the image judge and, if it came to that, the generation" (ADR 0014). **Falta:** no Cartão barato, conferir a duplicata antes de pagar; o juiz é cerca de metade do custo do Cartão (notas do mapa). Nome: *Erro barato*.

**teching.** 1: apertar o escudo ao bater no chão para levantar na hora (SmashWiki, "Tech"; "breakfall"). 2: recuperar no instante da queda apaga o estrago. 3: o produto se levanta sozinho: Tentar de novo não paga o texto de novo (ADR 0053), o Envio continua quando o Anki abre (ENV-18), o relato sai sozinho, o Consertar sozinho (`complemento/conserto_do_anki.py`). **Falta:** o agente se recupera sozinho uma vez, não em laço. Nome: *Levantar sozinho*.

**"no items, fox only, final destination".** 1: "an internet meme that mocks competitive play": sem itens, o personagem do topo, o cenário plano (SmashWiki). 2: tirar o acaso para medir só o que importa. 3: os benchmarks do Cartão barato (#1037, #1038, #1039): as mesmas Frases de teste, Idioma, Nível e fotos guardadas, só o modelo muda; e o caminho de fábrica sem escolha nenhuma. **Falta:** escrever a regra nos benchmarks. Nome: *Condição fixa*.

## O que isto muda no mapa

Nenhum ticket foi criado.

- **Ticket novo possível (fora do destino):** a *Folga da legenda* (coyote time), um defeito pequeno do overlay.
- **"O pipeline final do Cartão barato":** conferir a duplicata antes de pagar juiz e imagem; condição fixa nos três benchmarks.
- **"O agente que age sozinho":** mudar o rumo no meio (directional influence); recuperar-se uma vez, nunca em laço (teching, chain grab); terminar ou dizer em que espera está (liveness).
- **"A IA do PerpetualMiner dentro do produto" e a retrospectiva:** um momento do acerto que nunca prende (hitstop, impact frame, taunt cancel) e nenhuma conta "perfeita" sobre zero dados (vacuously true).
- **O teste dos 3 segundos** ganha nome e régua: progressive disclosure e information scent.
