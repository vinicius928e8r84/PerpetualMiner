import { custoMaximo } from './custo.mjs';
import { montarAPergunta } from './pergunta.mjs';
import { resumoDaPessoa, resumoDoPedido } from './resumo.mjs';

function limitesDe(plano, planos) {
  const limites = planos.get(plano);
  if (!limites) throw new Error('a credencial tem um plano que não existe');
  return limites;
}

export async function fazerOTextoDoCartao(pedido, { uid, plano }, d) {
  const limites = limitesDe(plano, d.planos);
  const pergunta = montarAPergunta(pedido, d.instrucoes);
  const pessoa = await resumoDaPessoa(uid, d.segredoDaPessoa);
  const resumo = await resumoDoPedido(pedido, d.segredoDaPessoa);
  const { reserva, recusa, volta } = await d.contador.reservar({ pessoa, cartao: pedido.cartao, resumo, limites, tetoGlobal: d.tetoGlobal, nanos: custoMaximo(pergunta) });
  if (recusa) return { recusa, volta };
  const { texto, falha, nanos } = await d.openai.pedirOTexto(pergunta);
  const usados = await d.contador.acertar({ reserva, entregue: !falha, nanos });
  return falha ? { recusa: falha } : { texto, restam: Math.max(limites.cartoes - usados, 0) };
}
