# O serviço que paga a IA dos cartões

Um Cloudflare Worker, separado do Worker do relato. A decisão está na [ADR 0069](../../docs/adr/0069-o-servico-do-perpetualminer-paga-os-modelos-do-cartao-com-teto-por-pessoa-e-por-dia.md); o que conta quando um Cartão se repete ou falha, na [ADR 0070](../../docs/adr/0070-o-cartao-repetido-conta-um-so-e-o-dinheiro-incerto-fica-reservado.md).

**Ele não está publicado, e nada o chama.** Não há workflow de publicação nem chave, e o `wrangler.toml` não diz o projeto do Firebase: sem `PROJETO_DO_FIREBASE` não há quem confira a conta, então ele responde `desligado` a todo pedido.

## A credencial

Só vale conta Google: conta de e-mail e senha ou anônima se cria aos montes.

`POST /credencial`, com o token da conta Google (Firebase) no cabeçalho `Authorization: Bearer`, responde `201` com `{ "credencial": "pm_…" }`, uma por computador, até 5 por conta (a mais velha cai). Os outros pedidos levam `Authorization: Bearer pm_…`. `DELETE /credencial` com a credencial revoga só ela; com o token da conta, todas. As duas respondem `204`.

## O plano

`POST /plano/teste`, com a credencial e `{ "instalacao" }` (um UUID que a extensão cria uma vez), responde `200` com `{ "plano": "teste" }` ou `{ "plano": "gratuito" }`. O teste vale `TESTE_EM_DIAS` dias, o de começar incluído, e sai um por conta Google e um por instalação; pedir de novo não recomeça. Com `TESTE_PEDE_CARTAO_DE_CREDITO = "sim"` ninguém começa o teste por aqui: não há ainda quem confirme o cartão de crédito. No plano gratuito valem `GRATUITO_EM_CARTOES_POR_DIA` Cartões, com 3 tentativas cada, no teto de quem não paga; com `0` o pedido é recusado. A credencial é conferida antes de o corpo do pedido ser lido e de novo quando ele termina de chegar: o plano que vale é o dessa hora.

## O pedido do texto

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
| `termo_secundario` | opcional, só `true`: o `termo` não é o primeiro da Frase, e o Cartão sai com frase nova |
| `correcao` | opcional, só em `en`: `termo_errado` (o Cartão saiu com outro Termo ou só parte dele) ou `frase_alterada` (a frente mudou a Frase; não vale com `termo_secundario`) |

Quem valida o Cartão é o motor. Para refazer, repete o mesmo `cartao` com os mesmos campos e acrescenta `correcao`: o texto do pedido de correção é escrito no servidor. Vale como um dos 3 pedidos do `cartao` e não conta outro Cartão.

O pedido não escolhe o modelo nem manda a instrução: ela mora em `instrucoes/`.

## A resposta

`200` com `{ "texto", "restam" }`: o texto do Cartão e quantos Cartões a pessoa ainda tem hoje. Fora isso, `{ "erro" }`:

| Status | `erro` | O que houve |
|---|---|---|
| 400 | `pedido_invalido` | um campo não serve; `campo` diz qual |
| 401 | `sem_credencial` | |
| 403 | `gratuito_sem_cartoes` | o teste acabou ou não começou, e o plano gratuito não tem Cartões com IA |
| 409 | `cartao_em_andamento` | o mesmo `cartao` já está sendo feito |
| 409 | `cartao_sem_texto` | pediram a imagem de um `cartao` cujo texto não foi entregue |
| 409 | `cartao_de_outro_pedido` | o mesmo `cartao` já veio com outra Frase, ou com outro campo diferente |
| 429 | `pedidos_do_cartao_acabaram` | o mesmo `cartao` já teve 3 pedidos |
| 429 | `dia_da_pessoa_acabou` | acabaram os Cartões do dia |
| 429 | `tentativas_do_dia_acabaram` | acabaram as tentativas do dia |
| 429 | `rede_cheia` | acabou o dinheiro do dia da rede de onde veio o pedido |
| 503 | `servico_cheio` | acabou o dinheiro do dia do grupo (quem paga ou quem não paga) |
| 503 | `imagem_nao_saiu` | a fal respondeu sem uma imagem que sirva |
| 503 | `fornecedor_fora` | a OpenAI não respondeu, falhou ou está sem vaga |
| 503 | `texto_nao_saiu` | a OpenAI respondeu, sem um texto que sirva |
| 503 | `desligado` | falta uma chave, um segredo, um teto ou quem confira a credencial |

Quando há hora para voltar, ela vem em `voltaEm` e no cabeçalho `Retry-After`.

## A imagem

`POST /cartoes/imagem`, com `{ "cartao", "cena" }` e mais nada: `cena` é a descrição da imagem, até 300 caracteres. **Não há campo para a Frase**; quem chama não pode copiá-la na `cena`. A resposta é `200` com `{ "imagem": "data:image/jpeg;base64,…" }`. Só sai para um `cartao` com texto entregue, no máximo 3 pedidos (a `cena` pode mudar de um para o outro, para tentar outro conceito), e não conta outro Cartão nem outra tentativa. A fal não devolve o uso, então cada imagem conta US$ 0,0016 fixos (512×512 a US$ 0,006 por megapixel, arredondado para cima).

O pedido à fal leva sempre `X-Fal-Store-IO: 0` e `sync_mode: true`: sem eles a fal guarda o pedido por 90 dias e deixa a imagem em endereço público. Há teste que falha se faltarem.

## O que ele guarda

O Durable Object `ContadorDoServico` guarda só contadores (gasto do dia por grupo e por rede, Cartões, tentativas e gasto da pessoa, pedidos de cada `cartao`, reservas abertas) e o HMAC de cada credencial. A rede é o IPv4, ou o /64 do IPv6 (um aparelho troca de endereço dentro do seu /64), também só como HMAC. A pessoa é o identificador da conta Google que vem no token (`firebase.identities["google.com"]`), e entra como HMAC-SHA-256 com `SEGREDO_DA_PESSOA`. Cada `cartao` guarda também um HMAC do pedido inteiro, só para recusar o mesmo identificador com outra Frase. Frase, Termo e Contexto não são gravados nem vão para log. Um alarme apaga cada contador no fim do dia seguinte; o HMAC da credencial e o da conta ficam até a credencial ser revogada ou cair pelo limite de 5.

O plano da conta é pedido pelo HMAC da pessoa, nunca pelo identificador da conta Google. O teste de cada conta e de cada instalação (esta também como HMAC) fica sem prazo, para não recomeçar. Cada conta marca até 5 instalações; em outras, ela segue no mesmo teste, sem gravar nada. O alarme só lê os contadores que têm prazo.

## Configuração

Em `wrangler.toml`: `PLANOS` (Cartões e tentativas por dia de cada plano, se é pago e, se houver, o teto em dólares da pessoa; o plano `teste` é obrigatório), `TETO_DO_TESTE_EM_DOLARES`, `TETO_DOS_PAGANTES_EM_DOLARES` e `TETO_POR_REDE_EM_DOLARES`. Segredos: `OPENAI_CHAVE`, `SEGREDO_DA_PESSOA` e `FAL_CHAVE` (sem ela só a imagem fica desligada). Para ligar faltam `PROJETO_DO_FIREBASE`, `TESTE_PEDE_CARTAO_DE_CREDITO` (`sim` ou `nao`) e `GRATUITO_EM_CARTOES_POR_DIA`: os dois últimos esperam a decisão do dono, e com o projeto posto e um deles faltando o serviço não sobe. Os preços do modelo estão em `src/custo.mjs`.

## Testes

- `node scripts/testar.mjs servico`: a OpenAI é de mentira e nada sai para a rede.
- `node servico/worker/test/local/rodada.mjs`, depois de `npm ci --prefix servico/worker`: o Worker no `wrangler dev`, com o contador de verdade e a OpenAI de mentira, incluindo matar o processo no meio de um pedido.
