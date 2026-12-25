import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cartao, HORA, umPedido, umServico } from './falsos.mjs';

const contas = { 'token-da-ana': 'uid-da-ana', 'token-da-bia': 'uid-da-bia' };
const INSTALACAO = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const OUTRA_INSTALACAO = 'aaaaaaaa-bbbb-4ccc-8ddd-ffffffffffff';

const comPlano = (env = {}) => umServico({
  conferirCredencial: null,
  conferirConta: async portador => contas[portador] ?? null,
  env: { TESTE_EM_DIAS: '7', TESTE_PEDE_CARTAO_DE_CREDITO: 'nao', GRATUITO_EM_CARTOES_POR_DIA: '0', ...env },
});

const nova = async (servico, quem = 'token-da-ana') => (await servico.pedir('', { caminho: '/credencial', quem })).corpo.credencial;
const comecar = (servico, portador, instalacao = INSTALACAO) => servico.pedir({ instalacao }, { caminho: '/plano/teste', portador });

test('sem teste comecado o plano e o gratuito, sem chamar a OpenAI nem contar nada', async () => {
  const servico = comPlano();
  const saida = await servico.pedir(umPedido(), { portador: await nova(servico) });
  assert.equal(saida.status, 403);
  assert.equal(saida.corpo.erro, 'gratuito_sem_cartoes');
  assert.equal(servico.openai.chamadas.length, 0);
  assert.deepEqual(servico.gastoPorDia(), []);
});

test('o teste comecado vale os dias configurados e depois acaba', async () => {
  const servico = comPlano({ TESTE_EM_DIAS: '2' });
  const credencial = await nova(servico);
  assert.deepEqual((await comecar(servico, credencial)).corpo, { plano: 'teste' });
  assert.equal((await servico.pedir(umPedido(1), { portador: credencial })).status, 200);
  servico.passar(24 * HORA);
  assert.equal((await servico.pedir(umPedido(2), { portador: credencial })).status, 200);
  servico.passar(24 * HORA);
  assert.equal((await servico.pedir(umPedido(3), { portador: credencial })).status, 403);
  assert.deepEqual((await comecar(servico, credencial)).corpo, { plano: 'gratuito' });
});

test('a imagem de quem ficou sem plano tambem e recusada, sem chamar a fal', async () => {
  const servico = comPlano({ TESTE_EM_DIAS: '1' });
  const credencial = await nova(servico);
  await comecar(servico, credencial);
  await servico.pedir(umPedido(1), { portador: credencial });
  servico.passar(24 * HORA);
  const saida = await servico.pedir({ cartao: cartao(1), cena: 'a lighthouse' }, { caminho: '/cartoes/imagem', portador: credencial });
  assert.equal(saida.status, 403);
  assert.equal(servico.fal.chamadas.length, 0);
});

const quandoOCorpoChega = (acontecer, corpo) => new ReadableStream({
  async pull(controle) {
    await acontecer();
    controle.enqueue(new TextEncoder().encode(JSON.stringify(corpo)));
    controle.close();
  },
}, { highWaterMark: 0 });

const DOS_CARTOES = {
  texto: umPedido(2),
  imagem: { cartao: cartao(1), cena: 'a lighthouse' },
};

for (const [rota, corpo] of Object.entries(DOS_CARTOES)) {
  test(`o plano que vale no pedido de ${rota} e o da hora em que o corpo termina de chegar`, async () => {
    const servico = comPlano({ TESTE_EM_DIAS: '1' });
    const credencial = await nova(servico);
    await comecar(servico, credencial);
    await servico.pedir(umPedido(1), { portador: credencial });
    const saida = await servico.pedir(quandoOCorpoChega(() => servico.passar(24 * HORA), corpo), { caminho: `/cartoes/${rota}`, portador: credencial });
    assert.equal(saida.status, 403);
    assert.equal(saida.corpo.erro, 'gratuito_sem_cartoes');
    assert.equal(servico.openai.chamadas.length, 1);
    assert.equal(servico.fal.chamadas.length, 0);
  });

  test(`sem credencial o corpo do pedido de ${rota} nem e lido`, async () => {
    const servico = comPlano();
    let lido = false;
    const saida = await servico.pedir(quandoOCorpoChega(() => { lido = true; }, corpo), { caminho: `/cartoes/${rota}`, portador: 'token-da-ana' });
    assert.equal(saida.status, 401);
    assert.equal(lido, false);
  });
}

test('a credencial revogada enquanto o corpo chega nao vale mais', async () => {
  const servico = comPlano();
  const credencial = await nova(servico);
  await comecar(servico, credencial);
  const revogar = () => servico.pedir('', { caminho: '/credencial', metodo: 'DELETE', portador: credencial });
  const saida = await servico.pedir(quandoOCorpoChega(revogar, umPedido(1)), { portador: credencial });
  assert.equal(saida.status, 401);
  assert.equal(servico.openai.chamadas.length, 0);
});

test('uma instalacao da um teste so, mesmo com outra conta', async () => {
  const servico = comPlano();
  assert.deepEqual((await comecar(servico, await nova(servico))).corpo, { plano: 'teste' });
  const daBia = await nova(servico, 'token-da-bia');
  assert.deepEqual((await comecar(servico, daBia)).corpo, { plano: 'gratuito' });
  assert.deepEqual((await comecar(servico, daBia, OUTRA_INSTALACAO)).corpo, { plano: 'teste' });
  assert.ok(!JSON.stringify([...servico.armazenamento.mapa]).includes(INSTALACAO));
});

test('a limpeza do dia apaga todo contador vencido e nao le o que fica sem prazo', async () => {
  const servico = comPlano();
  const credencial = await nova(servico);
  await comecar(servico, credencial);
  await servico.pedir(umPedido(1), { portador: credencial });
  await servico.pedir({ cartao: cartao(1), cena: 'a lighthouse' }, { caminho: '/cartoes/imagem', portador: credencial });
  await servico.contador.reservar({ pessoa: 'p', rede: 'r', grupo: 'teste', cartao: cartao(2), resumo: 'x', limites: { cartoes: 5, tentativas: 15 }, tetos: { grupo: 1e9, rede: 1e9 }, nanos: 1 });
  const { kv } = servico.armazenamento;
  const tipos = () => [...new Set(kv.list().map(([chave]) => chave.split(':')[0]))].sort();
  const semPrazo = ['credenciais', 'credencial', 'teste-da-conta', 'teste-da-instalacao'];
  assert.deepEqual(tipos(), ['cartao', 'gasto', 'imagem', 'pessoa', 'rede', 'reserva', ...semPrazo].sort());
  const lidos = [];
  const listar = kv.list;
  kv.list = opcoes => {
    const achados = listar(opcoes);
    lidos.push(...achados);
    return achados;
  };
  servico.passar(72 * HORA);
  await servico.objeto.alarm();
  assert.deepEqual(lidos.filter(([, { ate }]) => ate === undefined).map(([chave]) => chave), []);
  assert.deepEqual(tipos(), semPrazo);
});

test('o gratuito com Cartoes entrega essa quantidade por dia', async () => {
  const servico = comPlano({ GRATUITO_EM_CARTOES_POR_DIA: '1' });
  const credencial = await nova(servico);
  assert.equal((await servico.pedir(umPedido(1), { portador: credencial })).status, 200);
  assert.equal((await servico.pedir(umPedido(2), { portador: credencial })).corpo.erro, 'dia_da_pessoa_acabou');
});

test('quem diz que tem cartao de credito no pedido nao e ouvido', async () => {
  const servico = comPlano({ TESTE_PEDE_CARTAO_DE_CREDITO: 'sim' });
  const credencial = await nova(servico);
  assert.deepEqual((await comecar(servico, credencial)).corpo, { plano: 'gratuito' });
  const forjado = await servico.pedir({ instalacao: INSTALACAO, temCartaoDeCredito: true }, { caminho: '/plano/teste', portador: credencial });
  assert.equal(forjado.status, 400);
});

test('comecar o teste pede credencial, nao o token da conta, e uma instalacao valida', async () => {
  const servico = comPlano();
  assert.equal((await comecar(servico, 'token-da-ana')).status, 401);
  const saida = await comecar(servico, await nova(servico), 'abc');
  assert.equal(saida.status, 400);
  assert.equal(saida.corpo.campo, 'instalacao');
});

test('com PLANOS sem o plano teste o servico nao sobe, e a mensagem diz o que falta', () => {
  const PLANOS = JSON.stringify({ menor: { cartoes: 15, tentativas: 45, pago: true } });
  assert.throws(() => comPlano({ PLANOS }), { message: 'o serviço não sobe: falta o plano "teste" em PLANOS' });
});

test('o plano que vem de fora nao abre a rota do teste', async () => {
  const servico = umServico({ conferirCredencial: null, conferirConta: async () => 'uid', planoDe: async () => 'curto' });
  const saida = await comecar(servico, await nova(servico));
  assert.equal(saida.status, 503);
  assert.equal(saida.corpo.erro, 'desligado');
});
