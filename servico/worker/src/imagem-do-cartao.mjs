import { CUSTO_DA_IMAGEM } from './fal.mjs';
import { limitesDe, quemPaga } from './planos.mjs';
import { resumoDaPessoa, resumoDaRede, resumoDoPedido } from './resumo.mjs';

export async function fazerAImagemDoCartao(pedido, { uid, plano }, rede, d) {
  const limites = limitesDe(plano, d.planos);
  const { reserva, recusa, volta } = await d.contador.reservar({
    ...quemPaga(limites, d.tetos),
    operacao: 'imagem',
    pessoa: await resumoDaPessoa(uid, d.segredoDaPessoa),
    rede: await resumoDaRede(rede, d.segredoDaPessoa),
    cartao: pedido.cartao,
    resumo: await resumoDoPedido(pedido, d.segredoDaPessoa),
    limites,
    nanos: CUSTO_DA_IMAGEM,
  });
  if (recusa) return { recusa, volta };
  const { imagem, falha, nanos } = await d.fal.pedirAImagem(pedido.cena);
  await d.contador.acertar({ reserva, entregue: !falha, nanos });
  return falha ? { recusa: falha } : { imagem };
}
