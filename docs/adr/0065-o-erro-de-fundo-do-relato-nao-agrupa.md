# O erro de fundo do relato não agrupa

Todo relato leva o anel de erros (`erros`, até 20, ADR 0061). O Worker usava o primeiro erro do anel para reconhecer um relato repetido (a impressão de `relato/worker/src/impressao.mjs`). Quando a pessoa reportava da tela da prévia, o anel ainda tinha o erro antigo de `painel/painel-anki-previa.js:81` (x4, x6), e relatos de assuntos diferentes caíam na mesma issue só por causa dele (decisão do dono, pergunta 12).

**A regra.** O contrato passa ao `formato` 2: cada erro do anel leva `fundo`. A extensão guarda o momento do clique em Reportar (`cliqueEm`, no começo do `abrir` de cada tela: Painel, Boas-vindas, Minerar de uma foto, popup e vídeo) e marca `fundo: true` no erro cujo `quando` é **anterior** a ele; um erro do mesmo instante ou de depois, ligado ao que a pessoa relata, leva `fundo: false`. Sem `cliqueEm`, todos saem `true`. O Worker tira da impressão o erro de fundo: só o **primeiro erro com `fundo: false`** entra, como o primeiro erro entrava antes. Código, descrição, tela, versão e a regra da mesma instalação sem nada dito (#1082) continuam como estavam.

**Compatibilidade.** O Worker aceita o `formato` 1 e o 2. Um erro sem `fundo` (extensão antiga já instalada, ou relato guardado na fila antes da atualização) vale como de fundo, o que é o que o dono pediu para o erro antigo; o relato antigo continua aceito, só deixa de agrupar por erro. O Worker antigo recusa o formato 2 com 400, e a fila descarta o relato recusado por formato (ADR 0062): **o Worker novo é publicado antes da extensão nova**.

**Opções descartadas.** Perguntar à pessoa qual erro importa (ela não deve ter que saber); apagar o erro de fundo do relato (o dono ainda o vê na parte pública e na privada, só não agrupa por ele); decidir no Worker pela hora do erro (o Worker não sabe a hora do clique, e o relógio da pessoa e o do Worker diferem).

**Custo aceito.** O erro que a pessoa acabou de ver, imediatamente antes de clicar em Reportar, também é anterior ao clique: ele sai como de fundo e não agrupa. Quem reporta um aviso de erro leva o código da Voz do aviso, e esse código agrupa como antes.
