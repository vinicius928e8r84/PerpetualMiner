import { ROTAS_DA_ASSINATURA, STATUS_DA_ASSINATURA } from './assinatura.mjs';
import { criarACredencial, revogar } from './credencial.mjs';
import { fazerAImagemDoCartao } from './imagem-do-cartao.mjs';
import { lerOCorpo, lerOPedido, lerOPedidoDaImagem, lerOPedidoDoTeste, PedidoInvalido } from './pedido.mjs';
import { limitesDaConta, STATUS_DO_PLANO } from './plano-da-conta.mjs';
import { redeDe } from './rede.mjs';
import { fazerOTextoDoCartao } from './texto-do-cartao.mjs';

const STATUS_DA_RECUSA = {
  sem_credencial: 401,
  cartao_em_andamento: 409,
  cartao_sem_texto: 409,
  cartao_de_outro_pedido: 409,
  pedidos_do_cartao_acabaram: 429,
  tentativas_do_dia_acabaram: 429,
  dia_da_pessoa_acabou: 429,
  rede_cheia: 429,
  servico_cheio: 503,
  fornecedor_fora: 503,
  texto_nao_saiu: 503,
  imagem_nao_saiu: 503,
  desligado: 503,
  ...STATUS_DO_PLANO,
  ...STATUS_DA_ASSINATURA,
};

const responder = (status, corpo, cabecalhos = {}) => Response.json(corpo, { status, headers: { 'Cache-Control': 'no-store', ...cabecalhos } });

function recusar(recusa, volta, agora) {
  if (volta === undefined) return responder(STATUS_DA_RECUSA[recusa], { erro: recusa });
  const segundos = Math.max(Math.ceil((volta - agora) / 1000), 1);
  return responder(STATUS_DA_RECUSA[recusa], { erro: recusa, voltaEm: new Date(volta).toISOString() }, { 'Retry-After': String(segundos) });
}

const vazio = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

async function quemPede(requisicao, d) {
  const credencial = await d.conferirCredencial(requisicao);
  if (!credencial) return { recusa: 'sem_credencial' };
  const { limites, recusa } = limitesDaConta(credencial.plano, d);
  return recusa ? { recusa } : { conta: { uid: credencial.uid, limites } };
}

async function fazerOTexto(requisicao, d) {
  const { conta, recusa: daConta } = await quemPede(requisicao, d);
  if (daConta) return recusar(daConta);
  const pedido = lerOPedido(await lerOCorpo(requisicao));
  const { recusa, volta, texto, restam } = await fazerOTextoDoCartao(pedido, conta, redeDe(requisicao), d);
  return recusa ? recusar(recusa, volta, d.agora()) : responder(200, { texto, restam });
}

async function fazerAImagem(requisicao, d) {
  if (!d.fal) return recusar('desligado');
  const { conta, recusa: daConta } = await quemPede(requisicao, d);
  if (daConta) return recusar(daConta);
  const pedido = lerOPedidoDaImagem(await lerOCorpo(requisicao));
  const { recusa, volta, imagem } = await fazerAImagemDoCartao(pedido, conta, redeDe(requisicao), d);
  return recusa ? recusar(recusa, volta, d.agora()) : responder(200, { imagem });
}

async function darACredencial(requisicao, d) {
  if (!d.conferirConta) return recusar('desligado');
  const credencial = await criarACredencial(requisicao, d);
  return credencial ? responder(201, { credencial }) : recusar('sem_credencial');
}

async function tirarACredencial(requisicao, d) {
  if (!d.conferirConta) return recusar('desligado');
  return await revogar(requisicao, d) ? vazio(204) : recusar('sem_credencial');
}

async function comecarOTeste(requisicao, d) {
  if (!d.comecarOTeste) return recusar('desligado');
  const credencial = await d.conferirCredencial(requisicao);
  if (!credencial) return recusar('sem_credencial');
  const { instalacao } = lerOPedidoDoTeste(await lerOCorpo(requisicao));
  return responder(200, { plano: await d.comecarOTeste({ pessoa: credencial.uid, instalacao }) });
}

const daAssinatura = fazer => async (requisicao, d) => {
  const { recusa, corpo } = await fazer(requisicao, d);
  return recusa ? recusar(recusa) : responder(200, corpo);
};

const ROTAS = {
  '/cartoes/texto': { POST: fazerOTexto },
  '/cartoes/imagem': { POST: fazerAImagem },
  '/credencial': { POST: darACredencial, DELETE: tirarACredencial },
  '/plano/teste': { POST: comecarOTeste },
  ...Object.fromEntries(Object.entries(ROTAS_DA_ASSINATURA).map(([caminho, fazer]) => [caminho, { POST: daAssinatura(fazer) }])),
};

export async function atender(requisicao, dependencias) {
  const caminho = new URL(requisicao.url).pathname;
  if (!Object.hasOwn(ROTAS, caminho)) return vazio(404);
  const metodos = ROTAS[caminho];
  if (!Object.hasOwn(metodos, requisicao.method)) return new Response(null, { status: 405, headers: { Allow: Object.keys(metodos).join(', ') } });
  if (!dependencias.ligado) return recusar('desligado');
  try {
    return await metodos[requisicao.method](requisicao, dependencias);
  } catch (erro) {
    return erro instanceof PedidoInvalido ? responder(400, { erro: 'pedido_invalido', campo: erro.campo }) : responder(500, { erro: 'interno' });
  }
}
