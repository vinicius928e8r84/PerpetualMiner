# O contrato do relato

`exemplos.json` é o que a extensão e o Worker (o intermediário que cria as issues, #973) combinam: **um pedido** (`POST /relatos`) e **uma resposta de cada tipo** que a spec #970 descreve. Os dois lados o leem:

- **a extensão**: `testes/test_contrato_do_relato.js` confere que o relato que `lib/relato-montagem.js` monta tem a forma do pedido, e que `lib/relato-envio.js` entende cada resposta; o falso do Worker do e2e (`e2e/fakes/relatos.js`) responde por elas;
- **o Worker** (#973): os testes dele leem o mesmo arquivo.

Mudar só um lado quebra um teste, que diz o exemplo.

| Resposta | Status | O que a extensão faz |
|---|---|---|
| `criado` | 201 | "Relato enviado" com "Ver" (a issue pública). |
| `repetido` | 200 | O mesmo aviso: o relato virou "mais uma pessoa viu" numa issue que já existia. |
| `emRevisao` | 202 | "Relato enviado", sem "Ver": só foi ao repositório privado. |
| `formato` | 400 | Sai da fila (a fila é a fatia #972); por ora, "Não deu para enviar agora". |
| `limite` | 429 | Fica na fila, com `tentarDepoisDe` em segundos; a extensão diz "Limite de relatos atingido. Este sai sozinho a partir das HH:MM." (REL-04.limite; "amanhã a partir das HH:MM" quando a hora não é de hoje, REL-04.limiteAmanha; com a data se passa de amanhã, REL-04.limiteDia). |
| `indisponivel` | 5xx | Fica na fila; por ora, "Não deu para enviar agora". Sem rede é o mesmo caso. |

A **parte pública** do pedido é a lista fechada de `lib/relato-montagem.js`, copiada campo a campo (ADR 0061). A **parte privada** leva `mensagensDosErros` (a mensagem de cada erro do anel, passada pelo filtro, na ordem do anel) e, nos relatos do Painel, da Boas-vindas, de Minerar de uma foto e do vídeo, `captura`: a tela em JPEG (`data:image/jpeg;base64,…`, até 1,5 MB; ADR 0064). Quando a captura falha, ela não vai, e a trilha pública marca `CAPTURAR_TELA falhou`. O identificador da instalação vai ao lado, em `instalacao`.

O **anel** (`erros`, até 20) e a **trilha** (até 30) vêm de `lib/log-recente.js`: o anel leva contexto, nome do erro, arquivo e linha do pacote, `vezes`, `quando` (ao minuto) e `fundo` (formato 2), **sem a mensagem**; `idDoUltimoErro` é o id curto (`e-7f3a`) do último; a trilha leva `ha` (segundos atrás), `tipo` (`tela`, `mensagem`, `acao`) e `codigo` (uma tela da lista fechada, um código da Voz, ou `MINERAR`, `ENVIAR_AO_ANKI`, `LER_FOTO`, `CAPTURAR_TELA` com `resultado` `ok` ou `falhou`).

**Versões do contrato (`formato`).** O `formato` **2** (ADR 0065) acrescenta `fundo` a cada erro do anel: `true` quando o erro já tinha acontecido **antes do clique em Reportar** (estava no anel, mas a pessoa não o relata) e `false` quando aconteceu a partir do clique, ligado ao que ela relata. O pedido leva o momento do clique (`cliqueEm`, só dentro da extensão; ele não sai no relato): sem ele a extensão marca todos como `true`, e nunca inventa um erro ligado. O Worker aceita o `formato` **1 e o 2**: um erro sem `fundo` (extensão antiga, já instalada, ou relato antigo da fila de guardados) conta como de fundo, e **só um erro com `fundo: false` entra na impressão que agrupa os relatos**; o resto do agrupamento (#1082) fica igual. O Worker novo precisa estar publicado **antes** de a extensão que fala o formato 2 chegar às pessoas, porque o Worker antigo recusa o formato 2 (400).

`exemplos-do-privado.json` (um pedido com a parte privada inteira e três imagens) e `exemplos-do-filtro.json` (entradas e saídas do filtro do texto livre) são do Worker (`relato/worker/`, #973). Os testes do Worker leem os dois; `testes/test_relato_filtro.js` lê o do filtro, para o filtro da extensão e o do Worker não se afastarem.
