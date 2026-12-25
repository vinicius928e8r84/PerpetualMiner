import { RESULTADO } from './contagem.mjs';
import { lerPedido, PedidoRecusado, TETO_DO_CORPO } from './contrato.mjs';

const STATUS = Object.freeze({ [RESULTADO.CONTADO]: 201, [RESULTADO.REPETIDO]: 200, [RESULTADO.CHEIO]: 429 });

const responder = (status, corpo) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store' } });
const naoExiste = () => responder(404, { erro: 'nao_existe' });

async function receber(requisicao, contagem) {
  if (Number(requisicao.headers.get('content-length')) > TETO_DO_CORPO) return responder(400, { erro: 'grande_demais' });
  try {
    const resultado = await contagem.contar(lerPedido(await requisicao.text()));
    return responder(STATUS[resultado], { resultado });
  } catch (erro) {
    if (erro instanceof PedidoRecusado) return responder(400, { erro: erro.message });
    return responder(500, { erro: 'interno' });
  }
}

const podeVer = (requisicao, chave) => Boolean(chave) && requisicao.headers.get('authorization') === `Bearer ${chave}`;

export async function atender(requisicao, { ligado, chaveDoPainel, contagem }) {
  if (ligado !== 'sim') return naoExiste();
  const pedido = `${requisicao.method} ${new URL(requisicao.url).pathname}`;
  if (pedido === 'POST /contar') return receber(requisicao, contagem);
  if (pedido === 'GET /totais' && podeVer(requisicao, chaveDoPainel)) return responder(200, await contagem.totais());
  return naoExiste();
}
