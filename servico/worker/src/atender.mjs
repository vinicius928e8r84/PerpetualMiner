import { lerOCorpo, lerOPedido, PedidoInvalido } from './pedido.mjs';
import { redeDe } from './rede.mjs';
import { fazerOTextoDoCartao } from './texto-do-cartao.mjs';

const CAMINHO = '/cartoes/texto';
const STATUS_DA_RECUSA = {
  sem_credencial: 401,
  cartao_em_andamento: 409,
  cartao_de_outro_pedido: 409,
  pedidos_do_cartao_acabaram: 429,
  tentativas_do_dia_acabaram: 429,
  dia_da_pessoa_acabou: 429,
  rede_cheia: 429,
  servico_cheio: 503,
  fornecedor_fora: 503,
  texto_nao_saiu: 503,
  desligado: 503,
};

const responder = (status, corpo, cabecalhos = {}) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...cabecalhos } });

function recusar(recusa, volta, agora) {
  if (volta === undefined) return responder(STATUS_DA_RECUSA[recusa], { erro: recusa });
  const segundos = Math.max(Math.ceil((volta - agora) / 1000), 1);
  return responder(STATUS_DA_RECUSA[recusa], { erro: recusa, voltaEm: new Date(volta).toISOString() }, { 'Retry-After': String(segundos) });
}

function recusaDeRota(requisicao) {
  if (new URL(requisicao.url).pathname !== CAMINHO) return new Response(null, { status: 404 });
  return requisicao.method === 'POST' ? null : new Response(null, { status: 405, headers: { Allow: 'POST' } });
}

async function receber(requisicao, d) {
  if (!d.ligado) return recusar('desligado');
  const credencial = await d.conferirCredencial(requisicao);
  if (!credencial) return recusar('sem_credencial');
  const pedido = lerOPedido(await lerOCorpo(requisicao));
  const { recusa, volta, texto, restam } = await fazerOTextoDoCartao(pedido, credencial, redeDe(requisicao), d);
  return recusa ? recusar(recusa, volta, d.agora()) : responder(200, { texto, restam });
}

export async function atender(requisicao, dependencias) {
  const recusa = recusaDeRota(requisicao);
  if (recusa) return recusa;
  try {
    return await receber(requisicao, dependencias);
  } catch (erro) {
    return erro instanceof PedidoInvalido ? responder(400, { erro: 'pedido_invalido', campo: erro.campo }) : responder(500, { erro: 'interno' });
  }
}
