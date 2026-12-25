export const FORMATO = 1;
export const ETAPAS = Object.freeze(['visita', 'instalacao', 'primeiro_cartao', 'pagamento']);
export const ORIGENS = Object.freeze(['loja', 'landing', 'ankiweb', 'github', 'youtube', 'reddit', 'indicacao', 'outra', 'desconhecida']);
export const TETO_DO_CORPO = 300;

const CAMPOS = ['bilhete', 'etapa', 'formato', 'origem'];
const FORMA_DO_BILHETE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export class PedidoRecusado extends Error {}

const recusar = motivo => { throw new PedidoRecusado(motivo); };

function lerJson(bruto) {
  try {
    return JSON.parse(bruto);
  } catch {
    return recusar('nao_e_json');
  }
}

const temSoOsCampos = pedido => Object.keys(pedido).sort().join() === CAMPOS.join();
const ehObjeto = valor => Object.prototype.toString.call(valor) === '[object Object]';

export function lerPedido(bruto) {
  if (bruto.length > TETO_DO_CORPO) recusar('grande_demais');
  const pedido = lerJson(bruto);
  if (!ehObjeto(pedido) || !temSoOsCampos(pedido)) recusar('campos');
  if (pedido.formato !== FORMATO) recusar('formato');
  if (!ETAPAS.includes(pedido.etapa)) recusar('etapa');
  if (!ORIGENS.includes(pedido.origem)) recusar('origem');
  if (typeof pedido.bilhete !== 'string' || !FORMA_DO_BILHETE.test(pedido.bilhete)) recusar('bilhete');
  return { etapa: pedido.etapa, origem: pedido.origem, bilhete: pedido.bilhete };
}
