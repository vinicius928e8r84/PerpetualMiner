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

test('uma instalacao da um teste so, mesmo com outra conta', async () => {
  const servico = comPlano();
  assert.deepEqual((await comecar(servico, await nova(servico))).corpo, { plano: 'teste' });
  const daBia = await nova(servico, 'token-da-bia');
  assert.deepEqual((await comecar(servico, daBia)).corpo, { plano: 'gratuito' });
  assert.deepEqual((await comecar(servico, daBia, OUTRA_INSTALACAO)).corpo, { plano: 'teste' });
  assert.ok(!JSON.stringify([...servico.armazenamento.mapa]).includes(INSTALACAO));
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

test('o plano que vem de fora nao abre a rota do teste', async () => {
  const servico = umServico({ conferirCredencial: null, conferirConta: async () => 'uid', planoDe: async () => 'curto' });
  const saida = await comecar(servico, await nova(servico));
  assert.equal(saida.status, 503);
  assert.equal(saida.corpo.erro, 'desligado');
});
