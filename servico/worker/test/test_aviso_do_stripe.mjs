import assert from 'node:assert/strict';
import test from 'node:test';
import { umaLoja } from './assinante.mjs';
import { HORA, MINUTO } from './falsos.mjs';
import { assinar, DIA, MES } from './stripe-falso.mjs';

const PRAZO = 5 * DIA;

test('pagar ativa o plano, e só o de quem pagou', async () => {
  const { stripe, entrar, pedirAssinatura, entregarTudo, planoAgora } = umaLoja();
  const ana = await entrar('token-da-ana');
  const bia = await entrar('token-da-bia');
  const { corpo } = await pedirAssinatura(ana);
  await pedirAssinatura(bia);
  assert.equal(await planoAgora(ana), 'gratuito');
  stripe.pagarASessao(corpo.endereco);
  await entregarTudo();
  assert.deepEqual([await planoAgora(ana), await planoAgora(bia)], ['pago', 'gratuito']);
});

test('renovar estende o plano mais um período', async () => {
  const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  servico.passar(MES);
  stripe.renovar(assinatura);
  await entregarTudo();
  servico.passar(MES + PRAZO - MINUTO);
  assert.equal(await planoAgora(portador), 'pago');
  servico.passar(MINUTO);
  assert.equal(await planoAgora(portador), 'gratuito');
});

test('na falta de pagamento o plano dura o prazo, contado do fim do período pago, e novos avisos não o esticam', async () => {
  const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  servico.passar(MES);
  stripe.naoPagar(assinatura);
  await entregarTudo();
  servico.passar(PRAZO - MINUTO);
  stripe.mudar(assinatura, {});
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'pago');
  servico.passar(MINUTO);
  assert.equal(await planoAgora(portador), 'gratuito');
  stripe.mudar(assinatura, { status: 'unpaid' });
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'gratuito');
});

test('pagar o atraso devolve o plano', async () => {
  const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  servico.passar(MES);
  stripe.naoPagar(assinatura);
  servico.passar(PRAZO);
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'gratuito');
  stripe.pagarOAtraso(assinatura);
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'pago');
});

test('a primeira cobrança que não passou não dá plano nenhum', async () => {
  const { stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.faturas[0].status = 'open';
  stripe.mudar(assinatura, { status: 'incomplete' });
  await entregarTudo();
  assert.equal(await planoAgora(portador), 'gratuito');
});

for (const [como, cancelar] of Object.entries({
  'no fim do período': (stripe, assinatura) => stripe.cancelarNoFim(assinatura),
  'só com a data marcada': (stripe, assinatura) => stripe.mudar(assinatura, { cancel_at: assinatura.items.data[0].current_period_end }),
  'só com a marca do fim do período': (stripe, assinatura) => stripe.mudar(assinatura, { cancel_at_period_end: true }),
  'na hora': (stripe, assinatura) => stripe.encerrar(assinatura),
})) {
  test(`cancelado ${como} vale até o fim do período pago, sem o prazo da falta de pagamento`, async () => {
    const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
    const { portador, assinatura } = await assinante();
    cancelar(stripe, assinatura);
    await entregarTudo();
    servico.passar(MES - MINUTO);
    assert.equal(await planoAgora(portador), 'pago');
    servico.passar(MINUTO);
    assert.equal(await planoAgora(portador), 'gratuito');
  });
}

test('desistir do cancelamento devolve a renovação', async () => {
  const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.cancelarNoFim(assinatura);
  stripe.mudar(assinatura, { cancel_at: null, cancel_at_period_end: false });
  await entregarTudo();
  servico.passar(MES + HORA);
  assert.equal(await planoAgora(portador), 'pago');
});

const guardado = servico => servico.armazenamento.kv.list({ prefix: 'assinante:' }).map(([, { plano, valeAte }]) => ({ plano, valeAte }));

test('avisos repetidos e em qualquer ordem dão o mesmo resultado', async () => {
  const { servico, stripe, assinante, entregarTudo, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  servico.passar(MES);
  stripe.naoPagar(assinatura);
  stripe.pagarOAtraso(assinatura);
  stripe.cancelarNoFim(assinatura);
  const avisos = stripe.eventos.splice(0);
  await entregarTudo(avisos);
  const certo = guardado(servico);
  assert.equal(certo[0].valeAte, assinatura.items.data[0].current_period_end * 1000);
  for (const ordem of [avisos.toReversed(), [...avisos, ...avisos], [avisos[2], avisos[0], avisos[2], avisos[1]]]) {
    await entregarTudo(ordem);
    assert.deepEqual(guardado(servico), certo);
  }
  assert.equal(await planoAgora(portador), 'pago');
});

test('uma leitura velha do Stripe que chega por último não desfaz a nova', async () => {
  const { servico, stripe, assinante, entregar, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.mudar(assinatura, {});
  let soltar;
  const presa = new Promise(resolver => { soltar = resolver; });
  stripe.antesDeResponder = () => presa;
  const jaPedidos = stripe.pedidos.length;
  const lenta = entregar(stripe.eventos[0]);
  while (stripe.pedidos.length < jaPedidos + 2) await new Promise(resolver => { setTimeout(resolver, 1); });
  stripe.antesDeResponder = async () => {};
  stripe.cancelarNoFim(assinatura);
  assert.equal((await entregar(stripe.eventos[1])).status, 200);
  soltar();
  assert.equal((await lenta).status, 200);
  servico.passar(MES);
  assert.equal(await planoAgora(portador), 'gratuito');
});

test('só o aviso assinado, inteiro e dentro de 5 minutos é aceito', async () => {
  const { stripe, assinante, entregar, planoAgora } = umaLoja();
  const { portador, assinatura } = await assinante();
  stripe.faturas[0].status = 'void';
  stripe.encerrar(assinatura);
  const [aviso] = stripe.eventos;
  const agora = stripe.segundos();
  const antes = stripe.pedidos.length;
  const certa = assinar(aviso, agora);
  const recusados = {
    'sem cabeçalho': entregar(aviso, { assinatura: null }),
    'cabeçalho sem sentido': entregar(aviso, { assinatura: 'qualquer coisa' }),
    'outro segredo': entregar(aviso, { assinatura: `t=${agora},v1=${assinar(aviso, agora, 'whsec_outro')}` }),
    'só a versão de mentira': entregar(aviso, { assinatura: `t=${agora},v0=${certa}` }),
    'sem a hora': entregar(aviso, { assinatura: `v1=${certa}` }),
    'hora trocada': entregar(aviso, { assinatura: `t=${agora + 1},v1=${certa}` }),
    'corpo refeito': entregar(JSON.stringify(JSON.parse(aviso)), { assinatura: `t=${agora},v1=${certa}` }),
    velho: entregar(aviso, { segundos: agora - 301 }),
    'do futuro': entregar(aviso, { segundos: agora + 301 }),
    'grande demais': entregar(' '.repeat(300_000)),
    'que não é JSON': entregar('{'),
  };
  for (const [nome, resposta] of Object.entries(recusados)) {
    const { status, corpo } = await resposta;
    assert.deepEqual([nome, status, corpo.erro], [nome, 400, 'aviso_recusado']);
  }
  assert.equal(stripe.pedidos.length, antes);
  assert.equal(await planoAgora(portador), 'pago');
  assert.equal((await entregar(aviso, { assinatura: `t=${agora},v1=${'0'.repeat(64)},v1=${certa},v0=xx,destination=we_1` })).status, 200);
  assert.equal(await planoAgora(portador), 'gratuito');
  assert.equal((await entregar(aviso, { segundos: agora - 299 })).status, 200);
});

test('aviso de outro assunto ou de cliente que não é daqui é aceito sem perguntar nada ao Stripe', async () => {
  const { servico, stripe, assinante, entregar } = umaLoja();
  await assinante();
  const antes = [stripe.pedidos.length, JSON.stringify([...servico.armazenamento.mapa])];
  stripe.avisar('charge.refunded', { customer: 'cus_1' });
  stripe.avisar('invoice.paid', { customer: 'cus_999' });
  stripe.avisar('invoice.paid', { customer: null });
  for (const aviso of stripe.eventos) assert.equal((await entregar(aviso)).status, 200);
  assert.equal((await entregar('null')).status, 200);
  assert.deepEqual([stripe.pedidos.length, JSON.stringify([...servico.armazenamento.mapa])], antes);
});

test('quem já pagou não perde o plano se a configuração do pagamento sumir', async () => {
  const antes = umaLoja();
  const { portador } = await antes.assinante();
  const depois = umaLoja({ STRIPE_CHAVE: undefined });
  for (const [chave, valor] of antes.servico.armazenamento.mapa) depois.servico.armazenamento.kv.put(chave, valor);
  assert.equal(await depois.planoAgora(portador), 'pago');
  depois.servico.passar(MES + PRAZO);
  assert.equal(await depois.planoAgora(portador), 'gratuito');
});
