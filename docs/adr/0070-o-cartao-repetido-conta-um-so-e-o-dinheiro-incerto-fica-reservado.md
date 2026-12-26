# O mesmo Cartão repetido conta um só, e o dinheiro incerto fica reservado

**Estado: aceito em 25/12.** Completa a [ADR 0069](0069-o-servico-do-perpetualminer-paga-os-modelos-do-cartao-com-teto-por-pessoa-e-por-dia.md), que dizia só "uma falha devolve a reserva". Construído em `servico/worker/`, sem chave e sem publicação.

Um Envio repete pedidos: a rede cai, o Anki fecha, a OpenAI demora. Contar cada repetição tiraria Cartões da pessoa sem entregar nada. Não contar nenhuma deixaria um pedido em laço gastar sem limite. E um tempo esgotado não diz se a OpenAI cobrou. Por isso o Cartão, a tentativa e o dinheiro são três contas, com regras diferentes.

## Decisão

- **O mesmo Cartão repetido conta um só.** A Conexão dá um identificador a cada Cartão. Ele aceita até 3 pedidos, contando os que falham, e conta um Cartão no dia do primeiro. A regra vale até o fim do dia seguinte, quando o registro some.
- **O identificador só vale para o mesmo pedido.** Com outra Frase, ou outro campo diferente, é recusado sem chamar o fornecedor, sem gastar e sem contar. Para comparar, o contador guarda um HMAC do pedido, feito com o segredo do serviço: o texto não fica guardado.
- **Cada pedido reserva o próprio dinheiro.** O Cartão conta uma vez; o dólar conta sempre, no dia de cada pedido.
- **Um pedido de cada vez por Cartão.** Com um em andamento, o segundo é recusado sem chamar o fornecedor. A trava vence em 1 minuto, o dobro do prazo que o fornecedor tem para responder.
- **As tentativas do dia têm teto por pessoa e nunca voltam**, nem quando o Cartão volta. É a terceira conta, ao lado dos Cartões e dos dólares; no começo, 3 vezes os Cartões do plano.
- **O que volta depende do que se sabe:**

  | O que houve | O Cartão | O dinheiro |
  |---|---|---|
  | texto entregue | conta | acerta pelo `usage` |
  | o fornecedor recusou antes de gerar (400, 401, 403, 404 ou 429) e disse o erro | volta | volta |
  | texto cortado ou vazio | volta | acerta pelo `usage` |
  | o fornecedor falhou (5xx, 408 ou outro status), mesmo dizendo o erro | volta | **fica reservado**, porque pode ter sido cobrado |
| sem resposta, ou resposta que não dá para ler | volta | **fica reservado**, porque pode ter sido cobrado |
  | o Worker morreu entre reservar e acertar | fica contado, e o mesmo identificador pode repetir | **fica reservado** |
  | texto entregue sem `usage` que dê para ler | conta | **fica reservado** |

- **O acerto é sempre no dia da reserva**, mesmo quando a resposta chega depois da meia-noite.
- **A reserva é um teto de verdade**: conta um token por byte do que entra, ao preço mais caro de entrada, mais a saída máxima que o pedido permite.

## O que fica de fora

- O teto do dia pode fechar com dinheiro reservado que ninguém gastou. É o lado seguro do erro: o serviço para cedo em vez de gastar além.
- Um texto que o fornecedor entregou depois do prazo se perde, e a pessoa pede de novo.
