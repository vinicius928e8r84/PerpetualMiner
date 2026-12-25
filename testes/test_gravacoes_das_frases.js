'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');

const ARGUMENTOS = {
  apagar: [[1, 2]],
  editar: [1, { keywords: ['a@0'] }],
  editarVarias: [new Map([[1, { status: 'x' }], [2, { status: 'x' }]])],
  marcarEnviadas: [[1, 2]],
};
const OPERACOES = Object.keys(ARGUMENTOS);
const IDS = { apagar: ['1', '2'], editar: ['1'], editarVarias: ['1', '2'], marcarEnviadas: ['1', '2'] };

function abrir() {
  const errosDaPagina = [];
  const contexto = vm.createContext({ reportError: erro => errosDaPagina.push(erro.message) });
  contexto.globalThis = contexto;
  vm.runInContext(fs.readFileSync('painel/painel-frases-gravacoes.js', 'utf8'), contexto);
  const pendentes = [];
  const gravar = nome => (...args) => new Promise((resolve, reject) => { pendentes.push({ nome, args, resolve, reject }); });
  const gravacoes = contexto.PerpetualMiner.GravacoesDasFrases.acompanhar(Object.fromEntries(OPERACOES.map(nome => [nome, gravar(nome)])));
  const aplicados = [];
  const chegou = aviso => gravacoes.chegouAviso(emGravacao => aplicados.push([aviso, ...emGravacao]));
  return { gravacoes, historico: gravacoes.historico, pendentes, aplicados, chegou, errosDaPagina };
}

test('sem gravação em andamento, o aviso do disco vale inteiro, na hora', () => {
  const { aplicados, chegou } = abrir();
  chegou('A');
  chegou('B');
  assert.deepStrictEqual(aplicados, [['A'], ['B']]);
});

test('com duas gravações da mesma Frase, ela só é solta quando a segunda termina, e com o último aviso', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const primeira = historico.editar(1, { keywords: ['a@0'] });
  const segunda = historico.editar(1, { keywords: ['a@0', 'b@2'] });
  chegou('só a primeira');
  pendentes[0].resolve();
  await primeira;
  assert.deepStrictEqual(aplicados, [['só a primeira', '1'], ['só a primeira', '1']]);
  chegou('as duas');
  pendentes[1].resolve();
  await segunda;
  assert.deepStrictEqual(aplicados.slice(2), [['as duas', '1'], ['as duas']]);
});

test('com duas Frases sendo gravadas, a que termina é solta sem esperar a outra', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const primeira = historico.editar(1, {});
  const segunda = historico.editar(2, {});
  chegou('A');
  pendentes[0].resolve();
  await primeira;
  assert.deepStrictEqual(aplicados, [['A', '1', '2'], ['A', '2']]);
  pendentes[1].resolve();
  await segunda;
  assert.deepStrictEqual(aplicados.at(-1), ['A']);
});

for (const nome of OPERACOES) {
  test(`${nome} segura as Frases que grava, entrega os argumentos e devolve o resultado do Histórico`, async () => {
    const { historico, pendentes, aplicados, chegou } = abrir();
    const pronta = historico[nome](...ARGUMENTOS[nome]);
    chegou('A');
    assert.deepStrictEqual(aplicados, [['A', ...IDS[nome]]]);
    assert.deepStrictEqual([pendentes[0].nome, pendentes[0].args], [nome, ARGUMENTOS[nome]]);
    pendentes[0].resolve('resultado');
    assert.strictEqual(await pronta, 'resultado');
    assert.deepStrictEqual(aplicados.at(-1), ['A']);
  });
}

test('um aviso já aplicado não volta quando a gravação seguinte termina', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const primeira = historico.editar(1, {});
  chegou('A');
  pendentes[0].resolve();
  await primeira;
  const segunda = historico.editar(1, {});
  pendentes[1].resolve();
  await segunda;
  assert.deepStrictEqual(aplicados, [['A', '1'], ['A']]);
});

test('a gravação que falha solta a Frase e a falha chega a quem gravou', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const pronta = historico.apagar([1]);
  chegou('A');
  pendentes[0].reject(new Error('disco cheio'));
  await assert.rejects(pronta, /disco cheio/);
  assert.deepStrictEqual(aplicados, [['A', '1'], ['A']]);
});

test('um erro ao desenhar o aviso no fim da gravação vai para os erros da página, e quem gravou recebe o resultado', async () => {
  const { gravacoes, historico, pendentes, aplicados, chegou, errosDaPagina } = abrir();
  const pronta = historico.apagar([1]);
  gravacoes.chegouAviso(emGravacao => { if (emGravacao.size === 0) throw new Error('não desenhou'); });
  pendentes[0].resolve(1);
  assert.strictEqual(await pronta, 1);
  assert.deepStrictEqual(errosDaPagina, ['não desenhou']);
  chegou('B');
  assert.deepStrictEqual(aplicados, [['B']]);
});
