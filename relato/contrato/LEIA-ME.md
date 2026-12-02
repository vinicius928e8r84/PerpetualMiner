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
| `limite` | 429 | Fica na fila, com `tentarDepoisDe` em segundos; por ora, "Não deu para enviar agora". |
| `indisponivel` | 5xx | Fica na fila; por ora, "Não deu para enviar agora". Sem rede é o mesmo caso. |

A **parte pública** do pedido é a lista fechada de `lib/relato-montagem.js`, copiada campo a campo (ADR 0061). A **parte privada** leva, por ora, só `mensagens`: a mensagem de cada erro do anel, passada pelo filtro e ligada ao erro pelo `id`. O identificador da instalação vai ao lado, em `instalacao`.

O **anel** (`erros`, até 20) e a **trilha** (até 30) vêm de `lib/log-recente.js`: o anel leva contexto, nome do erro, arquivo e linha do pacote, `vezes` e `haSegundos`, **sem a mensagem**; `ultimoErro` é o `id` do último; a trilha leva `haSegundos`, `tipo` (`tela`, `mensagem`, `acao`) e `codigo` (uma tela da lista fechada, um código da Voz ou `MINERAR`, `ENVIAR_AO_ANKI`, `LER_FOTO` com `ok` ou `falhou`).
