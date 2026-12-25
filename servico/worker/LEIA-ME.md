# O serviço que paga a IA dos cartões

Um Cloudflare Worker, separado do Worker do relato. A decisão está na [ADR 0069](../../docs/adr/0069-o-servico-do-perpetualminer-paga-os-modelos-do-cartao-com-teto-por-pessoa-e-por-dia.md); o que conta quando um Cartão se repete ou falha, na [ADR 0070](../../docs/adr/0070-o-cartao-repetido-conta-um-so-e-o-dinheiro-incerto-fica-reservado.md).

**Ele não está publicado, e nada o chama.** Não há workflow de publicação, chave nem quem confira a credencial: `src/index.mjs` monta o Worker sem o verificador, então ele responde `desligado` a todo pedido.

## O pedido

`POST /cartoes/texto`, com a credencial da pessoa no cabeçalho `Authorization` e um JSON só com estes campos:

| Campo | O que é |
|---|---|
| `cartao` | o identificador do Cartão, um UUID em minúsculas; o mesmo quando o pedido se repete |
| `frase` | até 500 caracteres |
| `termo` | até 100 caracteres, sem o sinal `\|`, que na instrução separa um Cartão do outro |
| `contexto` | opcional, até 300 caracteres |
| `idioma` | `en` ou `ru` |
| `nivel` | `iniciante` |
| `explicacao` | `pt` |

O pedido não escolhe o modelo nem manda a instrução: ela mora em `instrucoes/`.

## A resposta

`200` com `{ "texto", "restam" }`: o texto do Cartão e quantos Cartões a pessoa ainda tem hoje. Fora isso, `{ "erro" }`:

| Status | `erro` | O que houve |
|---|---|---|
| 400 | `pedido_invalido` | um campo não serve; `campo` diz qual |
| 401 | `sem_credencial` | |
| 409 | `cartao_em_andamento` | o mesmo `cartao` já está sendo feito |
| 409 | `cartao_de_outro_pedido` | o mesmo `cartao` já veio com outra Frase, ou com outro campo diferente |
| 429 | `pedidos_do_cartao_acabaram` | o mesmo `cartao` já teve 3 pedidos |
| 429 | `dia_da_pessoa_acabou` | acabaram os Cartões do dia |
| 429 | `tentativas_do_dia_acabaram` | acabaram as tentativas do dia |
| 503 | `servico_cheio` | acabou o dinheiro do dia para todos |
| 503 | `fornecedor_fora` | a OpenAI não respondeu, falhou ou está sem vaga |
| 503 | `texto_nao_saiu` | a OpenAI respondeu, sem um texto que sirva |
| 503 | `desligado` | falta uma chave, um segredo, um teto ou quem confira a credencial |

Quando há hora para voltar, ela vem em `voltaEm` e no cabeçalho `Retry-After`.

## O que ele guarda

O Durable Object `ContadorDoServico` guarda só contadores: gasto do dia, Cartões e tentativas da pessoa, pedidos de cada `cartao` e reservas abertas. A pessoa entra como HMAC-SHA-256 com `SEGREDO_DA_PESSOA`. Cada `cartao` guarda também um HMAC do pedido inteiro, só para recusar o mesmo identificador com outra Frase. Frase, Termo e Contexto não são gravados nem vão para log. Um alarme apaga cada registro no fim do dia seguinte.

## Configuração

Em `wrangler.toml`: `PLANOS` (Cartões e tentativas por dia de cada plano) e `TETO_GLOBAL_EM_DOLARES`. Segredos: `OPENAI_CHAVE` e `SEGREDO_DA_PESSOA`. Os preços do modelo estão em `src/custo.mjs`.

## Testes

- `node scripts/testar.mjs servico`: a OpenAI é de mentira e nada sai para a rede.
- `node servico/worker/test/local/rodada.mjs`, depois de `npm ci --prefix servico/worker`: o Worker no `wrangler dev`, com o contador de verdade e a OpenAI de mentira, incluindo matar o processo no meio de um pedido.
