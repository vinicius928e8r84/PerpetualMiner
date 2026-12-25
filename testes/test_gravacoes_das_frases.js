'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');

const OPERACOES = ['apagar', 'editar', 'editarVarias', 'marcarEnviadas'];

function abrir() {
  const errosDaPagina = [];
  const contexto = vm.createContext({ reportError: erro => errosDaPagina.push(erro.message) });
  contexto.globalThis = contexto;
  vm.runInContext(fs.readFileSync('painel/painel-frases-gravacoes.js', 'utf8'), contexto);
  const pendentes = [];
  const gravar = nome => (...args) => new Promise((resolve, reject) => { pendentes.push({ nome, args, resolve, reject }); });
  const gravacoes = contexto.PerpetualMiner.GravacoesDasFrases.acompanhar(Object.fromEntries(OPERACOES.map(nome => [nome, gravar(nome)])));
  const aplicados = [];
  const chegou = aviso => gravacoes.quandoTerminarem(() => aplicados.push(aviso));
  return { gravacoes, historico: gravacoes.historico, pendentes, aplicados, chegou, errosDaPagina };
}

test('sem gravação em andamento, o aviso do disco vale na hora', () => {
  const { aplicados, chegou } = abrir();
  chegou('A');
  chegou('B');
  assert.deepStrictEqual(aplicados, ['A', 'B']);
});

test('com duas gravações em andamento, só o último aviso vale, uma vez, quando a segunda termina', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const primeira = historico.editar(1, { keywords: ['a@0'] });
  const segunda = historico.editar(1, { keywords: ['a@0', 'b@2'] });
  chegou('só a primeira');
  pendentes[0].resolve();
  await primeira;
  assert.deepStrictEqual(aplicados, []);
  chegou('as duas');
  pendentes[1].resolve();
  await segunda;
  assert.deepStrictEqual(aplicados, ['as duas']);
});

for (const nome of OPERACOES) {
  test(`${nome} segura o aviso, entrega os argumentos e devolve o resultado do Histórico`, async () => {
    const { historico, pendentes, aplicados, chegou } = abrir();
    const pronta = historico[nome]([1, 2], 'x');
    chegou('A');
    assert.deepStrictEqual(aplicados, []);
    assert.deepStrictEqual([pendentes[0].nome, pendentes[0].args], [nome, [[1, 2], 'x']]);
    pendentes[0].resolve('resultado');
    assert.strictEqual(await pronta, 'resultado');
    assert.deepStrictEqual(aplicados, ['A']);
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
  assert.deepStrictEqual(aplicados, ['A']);
});

test('a gravação que falha solta o aviso segurado e a falha chega a quem gravou', async () => {
  const { historico, pendentes, aplicados, chegou } = abrir();
  const pronta = historico.apagar([1]);
  chegou('A');
  pendentes[0].reject(new Error('disco cheio'));
  await assert.rejects(pronta, /disco cheio/);
  assert.deepStrictEqual(aplicados, ['A']);
});

test('um erro ao desenhar o aviso segurado vai para os erros da página, e quem gravou recebe o resultado', async () => {
  const { gravacoes, historico, pendentes, aplicados, chegou, errosDaPagina } = abrir();
  const pronta = historico.apagar([1]);
  gravacoes.quandoTerminarem(() => { throw new Error('não desenhou'); });
  pendentes[0].resolve(1);
  assert.strictEqual(await pronta, 1);
  assert.deepStrictEqual(errosDaPagina, ['não desenhou']);
  chegou('B');
  assert.deepStrictEqual(aplicados, ['B']);
});
