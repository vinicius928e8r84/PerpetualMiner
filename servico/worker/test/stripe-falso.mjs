import { createHmac } from 'node:crypto';

export const DIA = 86_400_000;
export const MES = 30 * DIA;
export const CHAVE = 'rk_test_dementira';
export const SEGREDO_DO_AVISO = 'whsec_dementira';
export const PRECO = 'price_dementira';
export const EMAIL = 'pessoa.inventada@example.com';

const VERSAO = '2026-12-16.endive';
const TEMPO_MINIMO_DA_SESSAO = 30 * 60;
const TEMPO_MAXIMO_DA_SESSAO = 24 * 3600;
const CAMPOS = {
  '/v1/customers': [],
  '/v1/checkout/sessions': ['mode', 'customer', 'line_items[0][price]', 'line_items[0][quantity]', 'currency', 'adaptive_pricing[enabled]', 'success_url', 'cancel_url', 'expires_at'],
  '/v1/billing_portal/sessions': ['customer', 'return_url'],
  '/v1/subscriptions': ['customer', 'limit'],
  '/v1/invoices': ['customer', 'status', 'limit'],
};

class Recusa extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

const exigir = (certo, code, status = 400) => { if (!certo) throw new Recusa(status, code); };

export const assinar = (corpo, segundos, segredo = SEGREDO_DO_AVISO) => createHmac('sha256', segredo).update(`${segundos}.${corpo}`).digest('hex');

export class StripeFalso {
  constructor() {
    this.agora = Date.now;
    this.pedidos = [];
    this.clientes = [];
    this.sessoes = [];
    this.assinaturas = [];
    this.faturas = [];
    this.eventos = [];
    this.repetidos = new Map();
    this.fora = false;
    this.antesDeResponder = async () => {};
  }

  get cobrancas() {
    return this.faturas.filter(fatura => fatura.status === 'paid').length;
  }

  segundos() {
    return Math.floor(this.agora() / 1000);
  }

  async buscar(url, { method, headers, body, signal }) {
    const endereco = new URL(url);
    const campos = Object.fromEntries(method === 'POST' ? new URLSearchParams(body) : endereco.searchParams);
    this.pedidos.push({ metodo: method, caminho: endereco.pathname, campos, cabecalhos: headers });
    if (this.fora) throw new TypeError(`sem rede para ${EMAIL}`);
    exigir(signal instanceof AbortSignal, 'sem_prazo');
    try {
      const resposta = await this.responder(method, endereco.pathname, campos, headers);
      const texto = JSON.stringify(resposta);
      await this.antesDeResponder(endereco.pathname);
      return new Response(texto, { status: 200 });
    } catch (erro) {
      if (!(erro instanceof Recusa)) throw erro;
      return Response.json({ error: { code: erro.code, message: `recusado para ${EMAIL}` } }, { status: erro.status });
    }
  }

  async responder(metodo, caminho, campos, cabecalhos) {
    exigir(cabecalhos.Authorization === `Bearer ${CHAVE}`, 'api_key_invalid', 401);
    exigir(cabecalhos['Stripe-Version'] === VERSAO, 'versao');
    exigir(Object.hasOwn(CAMPOS, caminho), 'resource_missing', 404);
    for (const campo of Object.keys(campos)) exigir(CAMPOS[caminho].includes(campo), `parameter_unknown ${campo}`);
    if (metodo === 'GET') return this.ler(caminho, campos);
    exigir(cabecalhos['Content-Type'] === 'application/x-www-form-urlencoded', 'formato');
    return this.semRepetir(cabecalhos['Idempotency-Key'], JSON.stringify([caminho, campos]), () => this.criar(caminho, campos));
  }

  async semRepetir(chave, pedido, criar) {
    if (chave === undefined) return criar();
    const antes = this.repetidos.get(chave);
    if (antes) {
      exigir(antes.pedido === pedido, 'idempotency_error');
      exigir(antes.pronto, 'idempotency_key_in_use', 409);
      return antes.resposta;
    }
    const novo = { pedido, pronto: false };
    this.repetidos.set(chave, novo);
    await new Promise(resolver => { setTimeout(resolver, 1); });
    try {
      novo.resposta = structuredClone(criar());
      novo.pronto = true;
      return novo.resposta;
    } catch (erro) {
      this.repetidos.delete(chave);
      throw erro;
    }
  }

  criar(caminho, campos) {
    if (caminho === '/v1/customers') return this.criarCliente();
    exigir(this.clientes.some(({ id }) => id === campos.customer), 'resource_missing');
    return caminho === '/v1/checkout/sessions' ? this.criarSessao(campos) : { object: 'billing_portal.session', url: `https://billing.stripe.com/p/${campos.customer}`, return_url: campos.return_url };
  }

  criarCliente() {
    const cliente = { id: `cus_${this.clientes.length + 1}`, object: 'customer' };
    this.clientes.push(cliente);
    return cliente;
  }

  criarSessao(campos) {
    const vida = Number(campos.expires_at) - this.segundos();
    exigir(vida >= TEMPO_MINIMO_DA_SESSAO && vida <= TEMPO_MAXIMO_DA_SESSAO, 'expires_at');
    exigir(campos['line_items[0][price]'] === PRECO && campos['line_items[0][quantity]'] === '1', 'line_items');
    exigir(campos.mode === 'subscription' && campos.currency === 'brl', 'mode');
    const id = `cs_test_${this.sessoes.length + 1}`;
    const sessao = { id, object: 'checkout.session', status: 'open', customer: campos.customer, expires_at: Number(campos.expires_at), url: `https://checkout.stripe.com/c/pay/${id}` };
    this.sessoes.push(sessao);
    return sessao;
  }

  ler(caminho, { customer, status }) {
    const doCliente = lista => lista.filter(item => item.customer === customer);
    if (caminho === '/v1/subscriptions') return { object: 'list', has_more: false, data: doCliente(this.assinaturas).filter(assinatura => assinatura.status !== 'canceled') };
    return { object: 'list', has_more: false, data: doCliente(this.faturas).filter(fatura => fatura.status === status).reverse() };
  }

  avisar(type, objeto) {
    const evento = { id: `evt_${this.eventos.length + 1}`, object: 'event', api_version: VERSAO, created: this.segundos(), livemode: false, type, data: { object: structuredClone({ ...objeto, customer_email: EMAIL }) } };
    this.eventos.push(JSON.stringify(evento, null, 2));
  }

  faturar(assinatura, status) {
    const { current_period_start: start, current_period_end: end } = assinatura.items.data[0];
    const fatura = { id: `in_${this.faturas.length + 1}`, object: 'invoice', customer: assinatura.customer, status, period_start: start, period_end: start, lines: { object: 'list', data: [{ period: { start, end } }] } };
    this.faturas.push(fatura);
    if (status === 'paid') this.avisar('invoice.paid', fatura);
    return fatura;
  }

  pagarASessao(url) {
    const sessao = this.sessoes.find(outra => outra.url === url);
    if (sessao.status !== 'open' || sessao.expires_at <= this.segundos()) return false;
    sessao.status = 'complete';
    const comeco = this.segundos();
    const assinatura = {
      id: `sub_${this.assinaturas.length + 1}`,
      object: 'subscription',
      customer: sessao.customer,
      status: 'active',
      cancel_at: null,
      cancel_at_period_end: false,
      items: { object: 'list', data: [{ current_period_start: comeco, current_period_end: comeco + (MES / 1000) }] },
    };
    this.assinaturas.push(assinatura);
    this.avisar('customer.subscription.created', { ...assinatura, status: 'incomplete' });
    this.faturar(assinatura, 'paid');
    this.avisar('customer.subscription.updated', assinatura);
    return true;
  }

  mudar(assinatura, mudanca, tipo = 'customer.subscription.updated') {
    Object.assign(assinatura, mudanca);
    this.avisar(tipo, assinatura);
  }

  virarOMes(assinatura) {
    const [item] = assinatura.items.data;
    item.current_period_start = item.current_period_end;
    item.current_period_end += MES / 1000;
    this.mudar(assinatura, {});
  }

  renovar(assinatura) {
    this.virarOMes(assinatura);
    this.faturar(assinatura, 'paid');
  }

  naoPagar(assinatura) {
    this.virarOMes(assinatura);
    this.faturar(assinatura, 'open');
    this.mudar(assinatura, { status: 'past_due' });
  }

  pagarOAtraso(assinatura) {
    for (const fatura of this.faturas.filter(outra => outra.customer === assinatura.customer && outra.status === 'open')) {
      fatura.status = 'paid';
      this.avisar('invoice.paid', fatura);
    }
    this.mudar(assinatura, { status: 'active' });
  }

  cancelarNoFim(assinatura) {
    this.mudar(assinatura, { cancel_at_period_end: true, cancel_at: assinatura.items.data[0].current_period_end });
  }

  encerrar(assinatura) {
    this.mudar(assinatura, { status: 'canceled' }, 'customer.subscription.deleted');
  }
}
