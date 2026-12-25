import assert from 'node:assert/strict';
import test from 'node:test';
import { ateChamar, comEspera, MEIA_NOITE_SEGUINTE, MINUTO, NANOS_DO_USO, responder, semResposta, textoPronto, umPedido, umServico } from './falsos.mjs';

const recusado = (saida, status, erro) => {
  assert.equal(saida.status, status, JSON.stringify(saida.corpo));
  assert.equal(saida.corpo.erro, erro);
};

const foraDoAr = responder({ error: { code: 'server_error' } }, 503);

test('o mesmo cartao ate 3 vezes: conta um Cartao so, e cada pedido paga o proprio dinheiro', async () => {
  const servico = umServico();
  for (let vez = 1; vez <= 3; vez += 1) {
    const saida = await servico.pedir(umPedido(1), { quem: 'ana:curto' });
    assert.equal(saida.status, 200);
    assert.equal(saida.corpo.restam, 0);
    assert.deepEqual(servico.gastoPorDia(), [vez * NANOS_DO_USO]);
  }
  recusado(await servico.pedir(umPedido(1)), 429, 'pedidos_do_cartao_acabaram');
  assert.equal(servico.openai.chamadas.length, 3);
});

const OUTROS_PEDIDOS = { frase: 'He gave up the search.', termo: 'search', contexto: 'Livro - O farol - cap. 3', idioma: 'ru' };

for (const [campo, valor] of Object.entries(OUTROS_PEDIDOS)) {
  test(`o mesmo cartao com outro ${campo} e recusado sem chamar a OpenAI, sem gastar e sem contar`, async () => {
    const servico = umServico();
    await servico.pedir(umPedido(1), { quem: 'ana:curto' });
    recusado(await servico.pedir(umPedido(1, { [campo]: valor }), { quem: 'ana:curto' }), 409, 'cartao_de_outro_pedido');
    assert.equal(servico.openai.chamadas.length, 1);
    assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
    assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 1 }]);
    assert.equal((await servico.pedir(umPedido(1), { quem: 'ana:curto' })).status, 200, 'o pedido de verdade ainda repete');
  });
}

test('o cartao que falhou e voltou continua preso ao primeiro pedido', async () => {
  const servico = umServico({ respostas: [foraDoAr, textoPronto()] });
  await servico.pedir(umPedido(1));
  recusado(await servico.pedir(umPedido(1, { frase: OUTROS_PEDIDOS.frase })), 409, 'cartao_de_outro_pedido');
  assert.equal((await servico.pedir(umPedido(1))).status, 200);
});

test('cada pedido do mesmo cartao reserva antes de chamar: a repeticao tambem para no teto do servico', async () => {
  const semLimite = umServico({ respostas: semResposta });
  await semLimite.pedir(umPedido());
  const [reserva] = semLimite.gastoPorDia();
  const servico = umServico({ env: { TETO_DO_TESTE_EM_DOLARES: String((reserva + NANOS_DO_USO - 1) / 1e9) } });
  assert.equal((await servico.pedir(umPedido(1))).status, 200);
  recusado(await servico.pedir(umPedido(1)), 503, 'servico_cheio');
  assert.equal(servico.openai.chamadas.length, 1);
});

test('a repeticao que falha nao devolve o Cartao que ja foi entregue', async () => {
  const servico = umServico({ respostas: [textoPronto(), foraDoAr] });
  await servico.pedir(umPedido(1), { quem: 'ana:curto' });
  recusado(await servico.pedir(umPedido(1), { quem: 'ana:curto' }), 503, 'fornecedor_fora');
  recusado(await servico.pedir(umPedido(2), { quem: 'ana:curto' }), 429, 'dia_da_pessoa_acabou');
});

test('o Cartao que falhou e voltou conta de novo quando o mesmo cartao e pedido outra vez', async () => {
  const servico = umServico({ respostas: [foraDoAr, textoPronto()] });
  await servico.pedir(umPedido(1));
  assert.equal((await servico.pedir(umPedido(1))).corpo.restam, 4);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 2 }]);
});

test('o mesmo cartao repetido depois da meia-noite nao conta outra vez', async () => {
  const servico = umServico();
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE) - MINUTO);
  await servico.pedir(umPedido(1));
  servico.passar(2 * MINUTO);
  assert.equal((await servico.pedir(umPedido(1))).corpo.restam, 5);
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO, NANOS_DO_USO], 'o dinheiro conta no dia de cada pedido');
});

test('o cartao de uma pessoa nao e o de outra com o mesmo identificador', async () => {
  const servico = umServico();
  await servico.pedir(umPedido(1), { quem: 'ana' });
  await servico.pedir(umPedido(1), { quem: 'bia' });
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 1 }, { cartoes: 1, tentativas: 1 }]);
});

test('o teto de tentativas do dia nunca volta: cartoes novos depois do tempo esgotado param nele', async () => {
  const servico = umServico({ respostas: semResposta });
  for (const numero of [1, 2]) recusado(await servico.pedir(umPedido(numero), { quem: 'ana:vigiado' }), 503, 'fornecedor_fora');
  const saida = await servico.pedir(umPedido(3), { quem: 'ana:vigiado' });
  recusado(saida, 429, 'tentativas_do_dia_acabaram');
  assert.equal(saida.corpo.voltaEm, MEIA_NOITE_SEGUINTE);
  assert.equal(servico.openai.chamadas.length, 2);
  servico.irPara(Date.parse(MEIA_NOITE_SEGUINTE));
  recusado(await servico.pedir(umPedido(3), { quem: 'ana:vigiado' }), 503, 'fornecedor_fora');
});

test('o erro que nao foi cobrado tambem gasta a tentativa', async () => {
  const servico = umServico({ respostas: responder({ error: { code: 'rate_limit_exceeded' } }, 429) });
  for (const numero of [1, 2]) await servico.pedir(umPedido(numero), { quem: 'ana:vigiado' });
  recusado(await servico.pedir(umPedido(3), { quem: 'ana:vigiado' }), 429, 'tentativas_do_dia_acabaram');
});

test('dois pedidos ao mesmo tempo com o mesmo cartao: so um chama a OpenAI', async () => {
  const espera = comEspera();
  const servico = umServico({ respostas: espera.responder });
  const pedidos = [servico.pedir(umPedido(1)), servico.pedir(umPedido(1))];
  await ateChamar(servico, 1);
  const segundo = await Promise.race(pedidos);
  recusado(segundo, 409, 'cartao_em_andamento');
  assert.equal(segundo.cabecalhos.get('retry-after'), '60');
  espera.soltar();
  assert.deepEqual((await Promise.all(pedidos)).map(saida => saida.status).sort(), [200, 409]);
  assert.equal(servico.openai.chamadas.length, 1);
  assert.deepEqual(servico.gastoPorDia(), [NANOS_DO_USO]);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 1 }]);
  assert.equal((await servico.pedir(umPedido(1))).status, 200, 'depois da resposta o mesmo cartao pode repetir');
});

function umServicoQueMorreNoMeio(opcoes) {
  const servico = umServico({ respostas: [() => new Promise(() => {}), textoPronto()], prazoEmMs: 10_000, ...opcoes });
  servico.pedir(umPedido(1), { quem: 'ana:curto' });
  return ateChamar(servico, 1).then(() => servico);
}

test('o Worker que morre entre reservar e acertar deixa a reserva contando como gasta naquele dia', async () => {
  const servico = await umServicoQueMorreNoMeio();
  const [reserva] = servico.gastoPorDia();
  assert.ok(reserva > NANOS_DO_USO);
  servico.passar(10 * MINUTO);
  assert.equal((await servico.pedir(umPedido(2), { quem: 'bia' })).status, 200);
  assert.deepEqual(servico.gastoPorDia(), [reserva + NANOS_DO_USO]);
  const justo = await umServicoQueMorreNoMeio({ env: { TETO_DO_TESTE_EM_DOLARES: String((reserva + NANOS_DO_USO) / 1e9) } });
  justo.passar(10 * MINUTO);
  recusado(await justo.pedir(umPedido(2), { quem: 'bia' }), 503, 'servico_cheio');
});

test('o cartao do Worker que morreu volta a aceitar pedido depois de 1 minuto, sem contar outro Cartao', async () => {
  const servico = await umServicoQueMorreNoMeio();
  servico.passar(MINUTO - 1);
  recusado(await servico.pedir(umPedido(1), { quem: 'ana:curto' }), 409, 'cartao_em_andamento');
  servico.passar(1);
  assert.equal((await servico.pedir(umPedido(1), { quem: 'ana:curto' })).status, 200);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 1, tentativas: 2 }]);
});

test('a resposta que chega tarde nao solta nem devolve o Cartao do pedido que veio depois', async () => {
  const tardia = comEspera(foraDoAr);
  const atual = comEspera();
  const servico = umServico({ respostas: [tardia.responder, atual.responder], prazoEmMs: 10_000 });
  const primeiro = servico.pedir(umPedido(1));
  await ateChamar(servico, 1);
  servico.passar(MINUTO);
  const segundo = servico.pedir(umPedido(1));
  await ateChamar(servico, 2);
  tardia.soltar();
  recusado(await primeiro, 503, 'fornecedor_fora');
  recusado(await servico.pedir(umPedido(1)), 409, 'cartao_em_andamento');
  atual.soltar();
  assert.equal((await segundo).corpo.restam, 4);
});

test('acertar a mesma reserva duas vezes nao devolve dinheiro duas vezes', async () => {
  const servico = await umServicoQueMorreNoMeio();
  const [chave] = [...servico.armazenamento.mapa.keys()].filter(nome => nome.startsWith('reserva:'));
  const acerto = { reserva: chave.slice('reserva:'.length), entregue: false, nanos: 0 };
  await servico.contador.acertar(acerto);
  await servico.contador.acertar(acerto);
  assert.deepEqual(servico.gastoPorDia(), [0]);
  assert.deepEqual(servico.pessoas(), [{ cartoes: 0, tentativas: 1 }]);
});
