'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const util = require('node:util');
const vm = require('node:vm');

const FONTE = path.join(__dirname, '..', 'lib', 'credencial-do-servico.js');
const ENDERECO = 'https://servico.exemplo.test';
const TOKEN = 'token-de-mentira-da-ana';
const CREDENCIAL = `pm_${'a1'.repeat(32)}`;
const SEGREDOS = [TOKEN, CREDENCIAL];

const comoTexto = valor => util.inspect(valor, { depth: null, showHidden: true, maxStringLength: null, maxArrayLength: null });
const temSegredo = valor => SEGREDOS.some(segredo => comoTexto(valor).includes(segredo));
const comoDado = valor => JSON.parse(JSON.stringify(valor));

function espiao(nome, chamadas) {
  return new Proxy(function () {}, {
    get: (_alvo, campo) => (typeof campo === 'symbol' || campo === 'then' ? undefined : espiao(`${nome}.${campo}`, chamadas)),
    set: (_alvo, campo, valor) => chamadas.push({ nome: `${nome}.${String(campo)}`, argumentos: [valor] }) > 0,
    apply: (_alvo, _este, argumentos) => { chamadas.push({ nome, argumentos }); },
  });
}

function abrir({ buscar, endereco = ENDERECO, globais = {} } = {}) {
  const chamadas = [];
  const pedidos = [];
  const espioes = Object.fromEntries(['console', 'chrome', 'localStorage', 'sessionStorage', 'indexedDB'].map(nome => [nome, espiao(nome, chamadas)]));
  const contexto = vm.createContext({ ...espioes, AbortSignal, ...globais });
  vm.runInContext(fs.readFileSync(FONTE, 'utf8'), contexto);
  const { CredencialDoServico } = contexto.PerpetualMiner;
  const servico = CredencialDoServico.criar({
    endereco,
    buscar: async (url, opcoes) => {
      pedidos.push({ url, opcoes });
      return buscar(url, opcoes);
    },
  });
  return { servico, chamadas, pedidos, CredencialDoServico };
}

const responder = (status, corpo) => async () => new Response(corpo === undefined ? null : JSON.stringify(corpo), { status });
const falhar = erro => async () => { throw erro; };
const erroComSegredo = () => new TypeError(`falhou com ${TOKEN} e ${CREDENCIAL}`, { cause: new Error(`Bearer ${CREDENCIAL}`) });

const RECUSAS = [
  ['401 sem_credencial', responder(401, { erro: 'sem_credencial' }), 'recusada'],
  ['503 desligado', responder(503, { erro: 'desligado' }), 'desligado'],
  ['503 sem dizer desligado', responder(503, { erro: 'outro' }), 'indisponivel'],
  ['503 sem corpo', responder(503), 'indisponivel'],
  ['500 interno', responder(500, { erro: 'interno' }), 'indisponivel'],
  ['404 sem corpo', responder(404), 'indisponivel'],
  ['405 sem corpo', responder(405), 'indisponivel'],
  ['200 que o contrato não tem', responder(200, { credencial: CREDENCIAL }), 'indisponivel'],
  ['a recusa que repete os segredos', responder(401, { erro: `${TOKEN} ${CREDENCIAL}` }), 'recusada'],
  ['a rede que cai com os segredos no erro', falhar(erroComSegredo()), 'indisponivel'],
  ['o prazo que vence', falhar(new DOMException('prazo', 'TimeoutError')), 'indisponivel'],
];

const DA_TROCA = [
  ['201 com a credencial', responder(201, { credencial: CREDENCIAL }), 'pronta'],
  ['201 sem credencial', responder(201, {}), 'indisponivel'],
  ['201 com a credencial cortada', responder(201, { credencial: CREDENCIAL.slice(0, -1) }), 'indisponivel'],
  ['201 com uma credencial que não é texto', responder(201, { credencial: [CREDENCIAL] }), 'indisponivel'],
  ['201 sem JSON', async () => new Response(`<p>${CREDENCIAL}</p>`, { status: 201 }), 'indisponivel'],
  ...RECUSAS,
];

const DA_REVOGACAO = [
  ['204 sem corpo', responder(204), 'revogada'],
  ['201 que não é da revogação', responder(201, { credencial: CREDENCIAL }), 'indisponivel'],
  ...RECUSAS,
];

const OPERACOES = [
  { nome: 'trocar', segredo: TOKEN, metodo: 'POST', casos: DA_TROCA },
  { nome: 'revogar', segredo: CREDENCIAL, metodo: 'DELETE', casos: DA_REVOGACAO },
];

for (const { nome, segredo, metodo, casos } of OPERACOES) {
  for (const [resposta, buscar, resultado] of casos) {
    test(`${nome}: ${resposta} vira ${resultado}, e nenhum segredo sai em log, erro ou armazenamento`, async () => {
      const { servico, chamadas, pedidos } = abrir({ buscar });
      const dito = await servico[nome](segredo).catch(erro => assert.fail(temSegredo(erro) ? 'o erro leva um segredo' : 'a operação lançou um erro'));
      assert.deepEqual(comoDado(dito), resultado === 'pronta' ? { resultado, credencial: CREDENCIAL } : { resultado });
      assert.deepEqual(chamadas.map(chamada => chamada.nome), [], 'nada vai para o console, o chrome nem o armazenamento da página');
      assert.equal(pedidos.length, 1);
      assert.equal(pedidos[0].opcoes.method, metodo);
    });
  }

  test(`${nome}: o segredo vai só no cabeçalho Authorization, sem cookie, sem cache e sem seguir desvio`, async () => {
    const { servico, pedidos } = abrir({ buscar: responder(401, { erro: 'sem_credencial' }) });
    await servico[nome](segredo);
    const [{ url, opcoes }] = pedidos;
    const { signal, ...resto } = opcoes;
    assert.equal(url, `${ENDERECO}/credencial`);
    assert.ok(signal instanceof AbortSignal);
    assert.deepEqual(comoDado(resto), { method: metodo, headers: { Authorization: `Bearer ${segredo}` }, credentials: 'omit', cache: 'no-store', redirect: 'error' });
  });

  test(`${nome}: sem o endereço do serviço, responde desligado e não pede nada`, async () => {
    const { servico, pedidos } = abrir({ buscar: responder(204), endereco: null });
    assert.deepEqual(comoDado(await servico[nome](segredo)), { resultado: 'desligado' });
    assert.deepEqual(pedidos, []);
  });
}

test('o endereço do serviço ainda não existe, então quem não o passa recebe desligado', async () => {
  const { CredencialDoServico } = abrir();
  assert.equal(CredencialDoServico.ENDERECO_DO_SERVICO, null);
  const servico = CredencialDoServico.criar({ buscar: () => assert.fail('pediu sem endereço') });
  assert.deepEqual(comoDado(await servico.trocar(TOKEN)), { resultado: 'desligado' });
});

test('sem um buscar de fora, o pedido sai pelo fetch do navegador com o prazo de 15 segundos', async () => {
  const sinalDoPrazo = Symbol('sinal do prazo');
  const prazos = [];
  const pedidos = [];
  const { CredencialDoServico } = abrir({
    globais: {
      AbortSignal: { timeout: prazo => { prazos.push(prazo); return sinalDoPrazo; } },
      fetch: async (url, opcoes) => {
        pedidos.push({ url, sinal: opcoes?.signal });
        return responder(201, { credencial: CREDENCIAL })();
      },
    },
  });
  const dito = await CredencialDoServico.criar({ endereco: ENDERECO }).trocar(TOKEN);
  assert.deepEqual(comoDado(dito), { resultado: 'pronta', credencial: CREDENCIAL });
  assert.deepEqual(prazos, [15000]);
  assert.deepEqual(pedidos, [{ url: `${ENDERECO}/credencial`, sinal: sinalDoPrazo }]);
});

test('trocar: um token vazio, com espaço ou que não é texto é recusado sem pedido', async () => {
  const { servico, pedidos } = abrir({ buscar: responder(201, { credencial: CREDENCIAL }) });
  for (const token of [undefined, null, '', 'dois pedaços', `${TOKEN}\n`, {}]) {
    assert.deepEqual(comoDado(await servico.trocar(token)), { resultado: 'recusada' });
  }
  assert.deepEqual(pedidos, []);
});

test('revogar: o token da conta é recusado sem pedido, porque derrubaria a credencial de todos os computadores', async () => {
  const { servico, pedidos } = abrir({ buscar: responder(204) });
  for (const portador of [TOKEN, undefined, '', `${CREDENCIAL}0`, CREDENCIAL.toUpperCase()]) {
    assert.deepEqual(comoDado(await servico.revogar(portador)), { resultado: 'recusada' });
  }
  assert.deepEqual(pedidos, []);
});

async function noWorker(opcoesDoServico = {}) {
  const { umPedido, umServico } = await import('../servico/worker/test/falsos.mjs');
  const worker = umServico({
    conferirCredencial: null,
    conferirConta: async token => (token === TOKEN ? 'uid-de-mentira' : null),
    planoDe: async () => 'teste',
    ...opcoesDoServico,
  });
  const buscar = async (url, { method, headers }) => {
    const portador = headers.Authorization.replace('Bearer ', '');
    const { status, corpo } = await worker.pedir('', { caminho: new URL(url).pathname, metodo: method, portador });
    return new Response(corpo && JSON.stringify(corpo), { status });
  };
  const usar = async (portador, numero) => (await worker.pedir(umPedido(numero), { portador })).status;
  return { ...abrir({ buscar }), usar };
}

test('com o Worker de verdade: a credencial trocada pede Cartão, e revogar uma não derruba a outra', async () => {
  const { servico, usar } = await noWorker();
  const { credencial } = await servico.trocar(TOKEN);
  const { credencial: outra } = await servico.trocar(TOKEN);
  assert.equal(await usar(credencial, 1), 200);
  assert.deepEqual(comoDado(await servico.revogar(credencial)), { resultado: 'revogada' });
  assert.equal(await usar(credencial, 2), 401);
  assert.equal(await usar(outra, 2), 200);
  assert.deepEqual(comoDado(await servico.trocar('token-falso')), { resultado: 'recusada' });
});

test('com o Worker de verdade desligado: trocar e revogar respondem desligado', async () => {
  const { servico } = await noWorker({ planoDe: null });
  assert.deepEqual(comoDado(await servico.trocar(TOKEN)), { resultado: 'desligado' });
  assert.deepEqual(comoDado(await servico.revogar(CREDENCIAL)), { resultado: 'desligado' });
});
