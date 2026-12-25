import { lerOAviso } from './aviso-do-stripe.mjs';
import { lerAConfiguracaoDaAssinatura } from './configuracao-da-assinatura.mjs';
import { criarOStripe, StripeFora } from './stripe.mjs';

const COBRADAS = ['active', 'past_due', 'unpaid'];

export const STATUS_DA_ASSINATURA = { aviso_recusado: 400, sem_assinatura: 404, ja_assina: 409, pagamento_fora: 503 };

const vaiRenovar = ({ status, cancel_at: fim, cancel_at_period_end: noFim }) => COBRADAS.includes(status) && !fim && !noFim;

function valeAte(vivas, faturas, prazoDaFalta) {
  const pagoAte = Math.max(0, ...faturas.flatMap(({ lines }) => lines.data.map(({ period }) => period.end * 1000)));
  return pagoAte > 0 && vivas.some(vaiRenovar) ? pagoAte + prazoDaFalta : pagoAte;
}

function criarAAssinatura({ configuracao, stripe, contador, agora }) {
  async function clienteDe(pessoa) {
    const assinante = await contador.lerAssinante({ pessoa });
    if (assinante) return assinante.cliente;
    return (await contador.guardarCliente({ pessoa, cliente: await stripe.criarCliente(`cliente:${pessoa}`) })).cliente;
  }

  async function assinar(pessoa) {
    const cliente = await clienteDe(pessoa);
    const venceEm = await contador.reservarPagina({ pessoa });
    if ((await stripe.assinaturasVivas(cliente)).length > 0) return { recusa: 'ja_assina' };
    return { corpo: { endereco: await stripe.abrirAAssinatura({ ...configuracao, cliente, venceEm }, `pagina:${pessoa}:${venceEm}`) } };
  }

  async function abrirOPortal(pessoa) {
    const assinante = await contador.lerAssinante({ pessoa });
    if (!assinante) return { recusa: 'sem_assinatura' };
    return { corpo: { endereco: await stripe.abrirOPortal(assinante.cliente, configuracao.voltaDoPortal) } };
  }

  async function atualizar(cliente) {
    const aberta = await contador.comecarLeitura({ cliente });
    if (!aberta) return;
    const [vivas, faturas] = await Promise.all([stripe.assinaturasVivas(cliente), stripe.faturasPagas(cliente)]);
    await contador.guardarLeitura({ ...aberta, plano: configuracao.plano, valeAte: valeAte(vivas, faturas, configuracao.prazoDaFalta) });
  }

  async function receberOAviso(requisicao) {
    const aviso = await lerOAviso(requisicao, { segredo: configuracao.segredoDoAviso, agora: agora() });
    if (!aviso) return { recusa: 'aviso_recusado' };
    if (aviso.cliente) await atualizar(aviso.cliente);
    return { corpo: { recebido: true } };
  }

  return { assinar, abrirOPortal, receberOAviso };
}

export function montarAAssinatura(env, { planos, buscar, prazoEmMs, contador, agora }) {
  const configuracao = lerAConfiguracaoDaAssinatura(env, planos);
  return configuracao && criarAAssinatura({ configuracao, stripe: criarOStripe({ buscar, chave: configuracao.chave, prazoEmMs }), contador, agora });
}

export function comOPlanoPago(plano, contador) {
  const pagoOu = async (pessoa, outro) => await contador.lerPlanoPago({ pessoa }) ?? outro();
  return {
    ...plano,
    planoDe: pessoa => pagoOu(pessoa, () => plano.planoDe(pessoa)),
    comecarOTeste: pedido => pagoOu(pedido.pessoa, () => plano.comecarOTeste(pedido)),
  };
}

const daPessoa = fazer => async (requisicao, d) => {
  const credencial = await d.conferirCredencial(requisicao);
  return credencial ? fazer(d.assinatura, credencial.uid) : { recusa: 'sem_credencial' };
};

const semOStripe = fazer => async (requisicao, d) => {
  if (!d.assinatura) return { recusa: 'desligado' };
  try {
    return await fazer(requisicao, d);
  } catch (erro) {
    if (erro instanceof StripeFora) return { recusa: 'pagamento_fora' };
    throw erro;
  }
};

export const ROTAS_DA_ASSINATURA = {
  '/assinatura': semOStripe(daPessoa((assinatura, pessoa) => assinatura.assinar(pessoa))),
  '/assinatura/portal': semOStripe(daPessoa((assinatura, pessoa) => assinatura.abrirOPortal(pessoa))),
  '/assinatura/aviso': semOStripe((requisicao, d) => d.assinatura.receberOAviso(requisicao)),
};
