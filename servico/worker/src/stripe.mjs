const API = 'https://api.stripe.com/v1/';
const VERSAO = '2026-12-16.endive';
const ENCERRADAS = ['canceled', 'incomplete_expired'];

export class StripeFora extends Error {
  constructor() {
    super('o Stripe não atendeu');
  }
}

export function criarOStripe({ buscar, chave, prazoEmMs }) {
  async function pedir(metodo, caminho, campos, repeticao) {
    const texto = new URLSearchParams(campos).toString();
    const daEscrita = metodo === 'POST' ? { 'Content-Type': 'application/x-www-form-urlencoded', ...(repeticao ? { 'Idempotency-Key': repeticao } : {}) } : {};
    try {
      const resposta = await buscar(API + caminho + (metodo === 'GET' ? `?${texto}` : ''), {
        method: metodo,
        headers: { Authorization: `Bearer ${chave}`, 'Stripe-Version': VERSAO, ...daEscrita },
        body: metodo === 'POST' ? texto : undefined,
        signal: AbortSignal.timeout(prazoEmMs),
      });
      if (resposta.ok) return await resposta.json();
    } catch {
      throw new StripeFora();
    }
    throw new StripeFora();
  }

  async function assinaturasVivas(cliente) {
    const { data } = await pedir('GET', 'subscriptions', { customer: cliente, limit: '100' });
    return data.filter(({ status }) => !ENCERRADAS.includes(status));
  }

  return {
    assinaturasVivas,
    faturasPagas: async cliente => (await pedir('GET', 'invoices', { customer: cliente, status: 'paid', limit: '10' })).data,
    criarCliente: async repeticao => (await pedir('POST', 'customers', {}, repeticao)).id,
    abrirOPortal: async (cliente, volta) => (await pedir('POST', 'billing_portal/sessions', { customer: cliente, return_url: volta })).url,
    abrirAAssinatura: async ({ cliente, preco, moeda, voltaDeQuemAssinou, voltaDeQuemDesistiu, venceEm }, repeticao) => (await pedir('POST', 'checkout/sessions', {
      mode: 'subscription',
      customer: cliente,
      'line_items[0][price]': preco,
      'line_items[0][quantity]': '1',
      currency: moeda,
      'adaptive_pricing[enabled]': 'false',
      success_url: voltaDeQuemAssinou,
      cancel_url: voltaDeQuemDesistiu,
      expires_at: String(venceEm / 1000),
    }, repeticao)).url,
  };
}
