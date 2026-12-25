import assert from 'node:assert/strict';
import { umPedido, umServico } from './falsos.mjs';
import { assinar, CHAVE, PRECO, SEGREDO_DO_AVISO, StripeFalso } from './stripe-falso.mjs';

export const CONFIGURACAO_DA_ASSINATURA = {
  STRIPE_CHAVE: CHAVE,
  STRIPE_SEGREDO_DO_AVISO: SEGREDO_DO_AVISO,
  STRIPE_PRECO: PRECO,
  STRIPE_MOEDA: 'brl',
  ASSINATURA_PLANO: 'pago',
  FALTA_DE_PAGAMENTO_EM_DIAS: '5',
  VOLTA_DE_QUEM_ASSINOU: 'https://example.com/assinou',
  VOLTA_DE_QUEM_DESISTIU: 'https://example.com/desistiu',
  VOLTA_DO_PORTAL: 'https://example.com/conta',
};

export const DO_PLANO = { TESTE_EM_DIAS: '7', TESTE_PEDE_CARTAO_DE_CREDITO: 'nao', GRATUITO_EM_CARTOES_POR_DIA: '0' };

const contas = { 'token-da-ana': 'uid-da-ana', 'token-da-bia': 'uid-da-bia' };

export function umaLoja(env = {}) {
  const stripe = new StripeFalso();
  const servico = umServico({
    conferirCredencial: null,
    conferirConta: async portador => contas[portador] ?? null,
    stripe,
    env: { ...DO_PLANO, ...CONFIGURACAO_DA_ASSINATURA, ...env },
  });

  const entrar = async (quem = 'token-da-ana') => (await servico.pedir('', { caminho: '/credencial', quem })).corpo.credencial;
  const pedirPara = (caminho, portador) => servico.pedir('', { caminho, portador });

  function entregar(corpo, { segundos = stripe.segundos(), assinatura = `t=${segundos},v1=${assinar(corpo, segundos)}` } = {}) {
    return servico.pedir(corpo, { caminho: '/assinatura/aviso', quem: '', cabecalhos: assinatura === null ? {} : { 'stripe-signature': assinatura } });
  }

  async function entregarTudo(eventos = stripe.eventos.splice(0)) {
    for (const evento of eventos) assert.equal((await entregar(evento)).status, 200);
  }

  async function assinante(quem) {
    const portador = await entrar(quem);
    const { status, corpo } = await pedirPara('/assinatura', portador);
    assert.equal(status, 200);
    assert.equal(stripe.pagarASessao(corpo.endereco), true);
    await entregarTudo();
    return { portador, assinatura: stripe.assinaturas.at(-1) };
  }

  let cartoes = 0;
  async function planoAgora(portador) {
    cartoes += 1;
    const { status, corpo } = await servico.pedir(umPedido(cartoes), { portador });
    if (status === 200) return 'pago';
    assert.deepEqual([status, corpo.erro], [403, 'gratuito_sem_cartoes']);
    return 'gratuito';
  }

  return { servico, stripe, entrar, planoAgora, pedirAssinatura: portador => pedirPara('/assinatura', portador), pedirPortal: portador => pedirPara('/assinatura/portal', portador), entregar, entregarTudo, assinante };
}
