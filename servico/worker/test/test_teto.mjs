import assert from 'node:assert/strict';
import test from 'node:test';
import { ateChamar, comEspera, HORA, MEIA_NOITE_SEGUINTE, NANOS_DO_USO, responder, semResposta, textoPronto, umPedido, umServico, USO } from './falsos.mjs';

const recusado = (saida, status, erro) => {
  assert.equal(saida.status, status, JSON.stringify(saida.corpo));
  assert.equal(saida.corpo.erro, erro);
};

const comErro = (status, code) => responder({ error: { code } }, status);

async function reservaDeUmPedido() {
  const servico = umServico({ respostas: semResposta });
  await servico.pedir(umPedido());
  return servico.gastoPorDia()[0];
}

const emDolares = nanos => String(nanos / 1e9);

test('a conta fecha pelo uso real, e o que era reserva sobra para os outros', async () => {
  const servico = umServico();
  await servico.pedir(umPedido());
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
  assert.ok(await reservaDeUmPedido() > NANOS_DO_USO, 'a reserva e maior que o uso');
});

test('o que veio do cache custa menos, e o que foi gravado nele custa mais', async () => {
  const servico = umServico({ respostas: textoPronto('ok', { input_tokens: 1000, input_tokens_details: { cached_tokens: 600, cache_write_tokens: 300 }, output_tokens: 10 }) });
  await servico.pedir(umPedido());
  assert.deepEqual(servico.gastoPorDia(), [(600 * 10) + (300 * 125) + (100 * 100) + (10 * 500)]);
});

for (const [caso, detalhe] of Object.entries({ 'sem o detalhe': undefined, 'com o que gravou nulo': { cached_tokens: 0, cache_write_tokens: null } })) {
  test(`${caso} do cache, a conta usa o preco mais caro`, async () => {
    const servico = umServico({ respostas: textoPronto('ok', { input_tokens: 1000, input_tokens_details: detalhe, output_tokens: 10 }) });
    await servico.pedir(umPedido());
    assert.deepEqual(servico.gastoPorDia(), [(1000 * 125) + (10 * 500)]);
  });
}

for (const [caso, uso] of Object.entries({ 'sem uso': null, 'uso negativo': { ...USO, output_tokens: -5 }, 'cache maior que a entrada': { ...USO, input_tokens_details: { cached_tokens: 5000 } } })) {
  test(`texto entregue ${caso}: o Cartao sai, e a reserva inteira fica como gasta`, async () => {
    const servico = umServico({ respostas: textoPronto('ok', uso) });
    assert.equal((await servico.pedir(umPedido())).status, 200);
    assert.deepEqual(servico.gastoPorDia(), [await reservaDeUmPedido()]);
  });
}

test('no fim do dia da pessoa: recusa com a hora em que volta, e meia-noite de Brasilia libera', async () => {
  const servico = umServico();
  for (let numero = 1; numero <= 5; numero += 1) assert.equal((await servico.pedir(umPedido(numero))).corpo.restam, 5 - numero);
  const saida = await servico.pedir(umPedido(6));
  recusado(saida, 429, 'dia_da_pessoa_acabou');
  assert.equal(saida.corpo.voltaEm, MEIA_NOITE_SEGUINTE);
  assert.equal(saida.cabecalhos.get('retry-after'), String(12 * 3600));
  assert.equal(servico.openai.chamadas.length, 5);
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE) - 1);
  recusado(await servico.pedir(umPedido(6)), 429, 'dia_da_pessoa_acabou');
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE));
  assert.equal((await servico.pedir(umPedido(6))).corpo.restam, 4);
});

test('o teto de uma pessoa nao encosta no de outra', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1), { quem: 'ana:curto' });
  recusado(await servico.pedir(umPedido(2), { quem: 'ana:curto' }), 429, 'dia_da_pessoa_acabou');
  assert.equal((await servico.pedir(umPedido(1), { quem: 'bia:curto' })).status, 200);
});

test('dois pedidos ao mesmo tempo no ultimo Cartao: so um passa', async () => {
  const espera = comEspera();
  const servico = umServico({ respostas: espera.responder });
  const pedidos = [1, 2].map(numero => servico.pedir(umPedido(numero), { quem: 'ana:curto' }));
  await ateChamar(servico, 1);
  espera.soltar();
  const status = (await Promise.all(pedidos)).map(saida => saida.status).sort();
  assert.deepEqual(status, [200, 429]);
  assert.equal(servico.openai.chamadas.length, 1);
});

test('o teto do dia do servico inteiro: quem passaria dele e recusado com a hora em que volta', async () => {
  const reserva = await reservaDeUmPedido();
  const servico = umServico({ env: { TETO_DO_TESTE_EM_DOLARES: emDolares(reserva + NANOS_DO_USO) } });
  assert.equal((await servico.pedir(umPedido(1), { quem: 'ana' })).status, 200);
  assert.equal((await servico.pedir(umPedido(2), { quem: 'bia' })).status, 200);
  const saida = await servico.pedir(umPedido(3), { quem: 'caio' });
  recusado(saida, 503, 'servico_cheio');
  assert.equal(saida.corpo.voltaEm, MEIA_NOITE_SEGUINTE);
  assert.equal(servico.openai.chamadas.length, 2);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 1 }, { cartoes: 1, tentativas: 1 }], 'a recusa nao gasta o dia de quem pediu');
});

test('dois pedidos ao mesmo tempo no fim do teto do servico: so um passa', async () => {
  const espera = comEspera();
  const servico = umServico({ respostas: espera.responder, env: { TETO_DO_TESTE_EM_DOLARES: emDolares(await reservaDeUmPedido()) } });
  const pedidos = ['ana', 'bia'].map(quem => servico.pedir(umPedido(), { quem }));
  await ateChamar(servico, 1);
  espera.soltar();
  assert.deepEqual((await Promise.all(pedidos)).map(saida => saida.status).sort(), [200, 503]);
});

test('o erro que a OpenAI nao cobrou devolve o Cartao e o dinheiro', async () => {
  for (const [status, erro] of [[400, 'texto_nao_saiu'], [401, 'texto_nao_saiu'], [403, 'texto_nao_saiu'], [404, 'texto_nao_saiu'], [429, 'fornecedor_fora']]) {
    const servico = umServico({ respostas: comErro(status, 'recusado') });
    recusado(await servico.pedir(umPedido()), 503, erro);
    assert.deepEqual(servico.gastoPorDia(), [0]);
    assert.deepEqual(servico.pessoas(), [{ cartoes: 0, tentativas: 1 }]);
  }
});

test('o texto cortado foi cobrado: devolve o Cartao e fica com o custo real', async () => {
  const servico = umServico({ respostas: responder({ status: 'incomplete', output: [{ type: 'message', content: [{ type: 'output_text', text: 'Anki' }] }], usage: USO }) });
  recusado(await servico.pedir(umPedido()), 503, 'texto_nao_saiu');
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
  assert.equal(servico.pessoas()[0].cartoes, 0);
});

test('o texto vazio nao e entregue como Cartao', async () => {
  const servico = umServico({ respostas: textoPronto('  ') });
  recusado(await servico.pedir(umPedido()), 503, 'texto_nao_saiu');
  assert.equal(servico.pessoas()[0].cartoes, 0);
});

const INCERTOS = {
  'tempo esgotado': semResposta,
  'conexao que cai': async () => { throw new TypeError('rede'); },
  'erro de quem fica no meio, sem o recado da OpenAI': async () => new Response('<html>Bad gateway</html>', { status: 502 }),
  ...Object.fromEntries([408, 500, 502, 503, 504].map(status => [`erro ${status} dito pela OpenAI`, comErro(status, 'server_error')])),
  'resposta 200 que nao da para ler': async () => new Response('{"status":'),
};

for (const [caso, resposta] of Object.entries(INCERTOS)) {
  test(`${caso}: o Cartao volta para a pessoa, e o dinheiro fica reservado`, async () => {
    const servico = umServico({ respostas: [resposta, textoPronto()] });
    recusado(await servico.pedir(umPedido(1), { quem: 'ana:curto' }), 503, 'fornecedor_fora');
    const reserva = await reservaDeUmPedido();
    assert.deepEqual(servico.gastoPorDia(), [reserva]);
    assert.equal((await servico.pedir(umPedido(2), { quem: 'ana:curto' })).status, 200, 'o Cartao voltou');
    assert.deepEqual(servico.gastoPorDia(), [reserva + NANOS_DO_USO]);
  });
}

test('a conta acerta no dia da reserva, mesmo se a resposta chega depois da meia-noite', async () => {
  const espera = comEspera();
  const servico = umServico({ respostas: espera.responder });
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE) - 1000);
  const pedido = servico.pedir(umPedido());
  await ateChamar(servico, 1);
  servico.passar(2000);
  espera.soltar();
  assert.equal((await pedido).corpo.restam, 5, 'o dia novo comeca inteiro');
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
});

test('a falha depois da meia-noite devolve o Cartao ao dia em que ele contou', async () => {
  const espera = comEspera(comErro(503, 'server_error'));
  const servico = umServico({ respostas: [espera.responder, textoPronto()] });
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE) - 1000);
  const pedido = servico.pedir(umPedido(1));
  await ateChamar(servico, 1);
  servico.passar(2000);
  assert.equal((await servico.pedir(umPedido(2))).corpo.restam, 4);
  espera.soltar();
  await pedido;
  assert.deepEqual(servico.pessoas(), [{ cartoes: 0, tentativas: 1 }, { cartoes: 1, tentativas: 1 }]);
});

test('o que venceu some sozinho no alarme, e o dia de hoje fica', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1));
  servico.passar(24 * HORA);
  await servico.pedir(umPedido(2));
  assert.equal(servico.gastoPorDia().length, 2);
  for (let vez = 0; servico.armazenamento.alarme !== null && vez < 6; vez += 1) {
    servico.irPara(servico.armazenamento.alarme);
    servico.armazenamento.alarme = null;
    await servico.objeto.alarm();
    if (vez === 1) assert.equal(servico.gastoPorDia().length, 1, 'so o dia mais novo ficou');
  }
  assert.equal(servico.armazenamento.mapa.size, 0);
  assert.equal(servico.armazenamento.alarme, null);
});

