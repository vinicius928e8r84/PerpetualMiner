import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIGURACAO_DA_ASSINATURA, umaLoja } from './assinante.mjs';
import { HORA, MINUTO, umPedido } from './falsos.mjs';
import { DIA, EMAIL, MES } from './stripe-falso.mjs';

const desligado = { status: 503, erro: 'desligado' };
const resumir = ({ status, corpo }) => ({ status, erro: corpo?.erro });

async function provarQueEstaDesligado(env) {
  const { servico, stripe, entrar, pedirAssinatura, pedirPortal, entregar, planoAgora } = umaLoja(env);
  const portador = await entrar();
  assert.deepEqual(resumir(await pedirAssinatura(portador)), desligado);
  assert.deepEqual(resumir(await pedirPortal(portador)), desligado);
  assert.deepEqual(resumir(await entregar('{}')), desligado);
  assert.equal(stripe.pedidos.length, 0);
  assert.equal(await planoAgora(portador), 'gratuito');
  const teste = await servico.pedir({ instalacao: umPedido().cartao }, { caminho: '/plano/teste', portador });
  assert.deepEqual([teste.status, teste.corpo], [200, { plano: 'teste' }]);
  assert.equal((await servico.pedir(umPedido(50), { portador })).corpo.restam, 4);
}

for (const nome of Object.keys(CONFIGURACAO_DA_ASSINATURA)) {
  test(`sem ${nome} as três rotas dizem que estão desligadas e o resto do serviço segue igual`, () => provarQueEstaDesligado({ [nome]: undefined }));
}

const NAO_SERVEM = {
  STRIPE_CHAVE: 'pk_test_dementira',
  STRIPE_SEGREDO_DO_AVISO: 'dementira',
  STRIPE_PRECO: '1990',
  STRIPE_MOEDA: 'reais',
  FALTA_DE_PAGAMENTO_EM_DIAS: '0',
  VOLTA_DE_QUEM_ASSINOU: 'http://example.com/',
  VOLTA_DO_PORTAL: 'conta',
};

for (const [nome, valor] of Object.entries({ ...NAO_SERVEM, ASSINATURA_PLANO: 'inexistente' })) {
  test(`${nome} com um valor que não serve deixa a assinatura desligada`, () => provarQueEstaDesligado({ [nome]: valor }));
}

test('um plano que não é pago não pode ser vendido', () => provarQueEstaDesligado({ ASSINATURA_PLANO: 'teste' }));

test('a assinatura abre a página do Stripe com o preço, a moeda e as voltas da configuração', async () => {
  const { stripe, entrar, pedirAssinatura } = umaLoja();
  const { status, corpo } = await pedirAssinatura(await entrar());
  assert.deepEqual([status, corpo], [200, { endereco: 'https://checkout.stripe.com/c/pay/cs_test_1' }]);
  const { campos } = stripe.pedidos.at(-1);
  assert.equal(Number(campos.expires_at), stripe.segundos() + (HORA / 1000));
  delete campos.expires_at;
  assert.deepEqual(campos, {
    mode: 'subscription',
    customer: 'cus_1',
    'line_items[0][price]': 'price_dementira',
    'line_items[0][quantity]': '1',
    currency: 'brl',
    'adaptive_pricing[enabled]': 'false',
    success_url: 'https://example.com/assinou',
    cancel_url: 'https://example.com/desistiu',
  });
});

test('sem credencial ninguém abre a assinatura nem o portal', async () => {
  const { stripe, pedirAssinatura, pedirPortal } = umaLoja();
  assert.deepEqual(resumir(await pedirAssinatura('pm_falsa')), { status: 401, erro: 'sem_credencial' });
  assert.deepEqual(resumir(await pedirPortal('pm_falsa')), { status: 401, erro: 'sem_credencial' });
  assert.equal(stripe.pedidos.length, 0);
});

test('o portal abre só para quem já passou pela assinatura, e é o da própria pessoa', async () => {
  const { entrar, assinante, pedirPortal } = umaLoja();
  assert.deepEqual(resumir(await pedirPortal(await entrar('token-da-bia'))), { status: 404, erro: 'sem_assinatura' });
  const ana = await assinante('token-da-ana');
  const bia = await assinante('token-da-bia');
  assert.equal((await pedirPortal(ana.portador)).corpo.endereco, 'https://billing.stripe.com/p/cus_1');
  assert.equal((await pedirPortal(bia.portador)).corpo.endereco, 'https://billing.stripe.com/p/cus_2');
});

test('pedir a assinatura de novo devolve a mesma página, também com outra credencial da mesma conta', async () => {
  const { servico, stripe, entrar, pedirAssinatura } = umaLoja();
  const primeira = await pedirAssinatura(await entrar());
  servico.passar(40 * MINUTO);
  const segunda = await pedirAssinatura(await entrar());
  assert.equal(segunda.corpo.endereco, primeira.corpo.endereco);
  assert.deepEqual([stripe.clientes.length, stripe.sessoes.length], [1, 1]);
});

test('duas abas ao mesmo tempo abrem uma página só, e só uma cobrança sai', async () => {
  const { stripe, entrar, pedirAssinatura } = umaLoja();
  const portador = await entrar();
  const respostas = await Promise.all(Array.from({ length: 5 }, () => pedirAssinatura(portador)));
  for (const { status, corpo } of respostas) assert.ok(status === 200 || corpo.erro === 'pagamento_fora');
  const { corpo } = await pedirAssinatura(portador);
  assert.deepEqual([stripe.clientes.length, stripe.sessoes.length], [1, 1]);
  assert.deepEqual([stripe.pagarASessao(corpo.endereco), stripe.pagarASessao(corpo.endereco)], [true, false]);
  assert.equal(stripe.cobrancas, 1);
});

test('uma página nova só nasce depois que a anterior venceu', async () => {
  const { servico, stripe, entrar, pedirAssinatura } = umaLoja();
  const portador = await entrar();
  const antiga = (await pedirAssinatura(portador)).corpo.endereco;
  servico.passar(HORA + MINUTO - 1);
  assert.equal((await pedirAssinatura(portador)).corpo.endereco, antiga);
  servico.passar(1);
  const nova = (await pedirAssinatura(portador)).corpo.endereco;
  assert.notEqual(nova, antiga);
  assert.deepEqual([stripe.pagarASessao(antiga), stripe.pagarASessao(nova)], [false, true]);
  assert.equal(stripe.cobrancas, 1);
});

test('se dois clientes do Stripe chegam para a mesma conta, vale o primeiro, e só conta em HMAC é guardada', async () => {
  const { servico: { contador, armazenamento } } = umaLoja();
  const pessoa = 'a'.repeat(64);
  assert.equal((await contador.guardarCliente({ pessoa, cliente: 'cus_1' })).cliente, 'cus_1');
  assert.equal((await contador.guardarCliente({ pessoa, cliente: 'cus_2' })).cliente, 'cus_1');
  await assert.rejects(contador.guardarCliente({ pessoa: 'uid-da-ana', cliente: 'cus_3' }), /HMAC/);
  assert.equal(armazenamento.kv.list({ prefix: 'cliente-do-stripe:' }).length, 1);
});

test('quem já assina é recusado, mesmo antes de o aviso chegar e mesmo devendo', async () => {
  const { servico, stripe, entrar, pedirAssinatura } = umaLoja();
  const portador = await entrar();
  stripe.pagarASessao((await pedirAssinatura(portador)).corpo.endereco);
  const [assinatura] = stripe.assinaturas;
  for (const status of ['active', 'past_due', 'unpaid', 'incomplete', 'trialing', 'paused']) {
    assinatura.status = status;
    servico.passar(2 * HORA);
    assert.deepEqual(resumir(await pedirAssinatura(portador)), { status: 409, erro: 'ja_assina' });
  }
  assert.deepEqual([stripe.sessoes.length, stripe.cobrancas], [1, 1]);
});

test('quem cancelou e viu o período acabar pode assinar de novo, com o mesmo cliente do Stripe', async () => {
  const { servico, stripe, assinante, pedirAssinatura, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.cancelarNoFim(assinatura);
  servico.passar(MES);
  stripe.encerrar(assinatura);
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'gratuito');
  assert.equal(stripe.pagarASessao((await pedirAssinatura(portador)).corpo.endereco), true);
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'pago');
  assert.equal(stripe.clientes.length, 1);
});

test('com o Stripe fora nada é aberto nem mudado, e a volta funciona', async () => {
  const { stripe, assinante, entrar, pedirAssinatura, pedirPortal, entregar, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  const daBia = await entrar('token-da-bia');
  stripe.encerrar(assinatura);
  stripe.fora = true;
  assert.deepEqual(resumir(await pedirAssinatura(daBia)), { status: 503, erro: 'pagamento_fora' });
  assert.deepEqual(resumir(await pedirPortal(portador)), { status: 503, erro: 'pagamento_fora' });
  assert.deepEqual(resumir(await entregar(stripe.eventos[0])), { status: 503, erro: 'pagamento_fora' });
  assert.equal(await planoAgora(portador), 'pago');
  stripe.fora = false;
  await entregarTudo();
  assert.equal((await pedirAssinatura(daBia)).status, 200);
});

test('nada do que é guardado, respondido ou escrito em registro tem chave, e-mail, aviso ou conta', async t => {
  const escritos = [];
  for (const nome of ['log', 'info', 'warn', 'error', 'debug']) t.mock.method(console, nome, (...partes) => { escritos.push(partes.join(' ')); });
  const { servico, stripe, assinante, pedirAssinatura, pedirPortal, entregar, entregarTudo } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.naoPagar(assinatura);
  const respostas = [await pedirPortal(portador), await entregar(stripe.eventos[0]), await entregar(stripe.eventos[0], { assinatura: 't=1,v1=00' })];
  await entregarTudo();
  stripe.fora = true;
  stripe.mudar(assinatura, {});
  respostas.push(await pedirAssinatura(portador), await pedirPortal(portador), await entregar(stripe.eventos[0]));
  const tudo = JSON.stringify([respostas.map(({ corpo }) => corpo), [...servico.armazenamento.mapa]]);
  for (const segredo of [CONFIGURACAO_DA_ASSINATURA.STRIPE_CHAVE, CONFIGURACAO_DA_ASSINATURA.STRIPE_SEGREDO_DO_AVISO, EMAIL, 'uid-da-ana', 'evt_', 'in_', 'sub_']) assert.ok(!tudo.includes(segredo), segredo);
  assert.ok(!JSON.stringify(stripe.pedidos).includes('uid-da-ana'));
  assert.deepEqual(escritos, []);
});

test('quem está no teste, e o que já estava guardado antes da assinatura existir, continuam como estavam', async () => {
  const { servico, entrar, assinante, pedirPortal } = umaLoja();
  const portador = await entrar();
  const [[, { pessoa }]] = servico.armazenamento.kv.list({ prefix: 'credencial:' });
  const comecou = Math.floor((Date.parse('2026-12-28T15:00:00Z') - (3 * HORA)) / DIA);
  servico.armazenamento.kv.put(`teste-da-conta:${pessoa}`, { ultimoDia: comecou + 1 });
  await assinante('token-da-bia');
  assert.equal((await servico.pedir(umPedido(60), { portador })).corpo.restam, 4);
  assert.equal((await pedirPortal(portador)).status, 404);
  servico.passar(2 * DIA);
  assert.equal((await servico.pedir(umPedido(61), { portador })).corpo.erro, 'gratuito_sem_cartoes');
});

test('quem assina e pede o teste continua no pago e não gasta o teste', async () => {
  const { servico, stripe, assinante, entregarTudo } = umaLoja();
  const { portador, assinatura } = await assinante();
  const pedirOTeste = async () => (await servico.pedir({ instalacao: umPedido().cartao }, { caminho: '/plano/teste', portador })).corpo.plano;
  assert.equal(await pedirOTeste(), 'pago');
  stripe.cancelarNoFim(assinatura);
  await entregarTudo();
  servico.passar(MES);
  assert.equal(await pedirOTeste(), 'teste');
});
