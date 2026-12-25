'use strict';

const assert = require('assert');
const test = require('node:test');

globalThis.PerpetualMiner = {};
require('../lib/voz/lingua.js');
const { LinguaDaInterface } = globalThis.PerpetualMiner;

const BILINGUE = '5.10.0';

const espelhoDe = (valores = {}) => ({ valores, getItem: chave => valores[chave] ?? null, setItem: (chave, valor) => { valores[chave] = valor; } });

function computador({ navegador = 'en-US', primeiraBilingue = BILINGUE } = {}) {
  const guardado = {};
  const area = { get: async chave => (chave in guardado ? { [chave]: guardado[chave] } : {}), set: async valores => { Object.assign(guardado, valores); } };
  const abrir = async () => {
    const lingua = LinguaDaInterface.criar({ primeiraBilingue, navegador: () => navegador, area });
    await lingua.carregar();
    return lingua;
  };
  return {
    guardado,
    aoInstalar: async evento => (await abrir()).aoInstalar(evento),
    lingua: async () => (await abrir()).atual(),
  };
}

for (const [navegador, esperada] of [['pt-BR', 'pt'], ['pt-PT', 'pt'], ['pt', 'pt'], ['PT-br', 'pt'], ['en-US', 'en'], ['es-419', 'en'], ['ja', 'en'], ['pta', 'en'], ['', 'en'], [undefined, 'en']]) {
  test(`quem instala com o navegador em ${JSON.stringify(navegador)} recebe ${esperada}`, async () => {
    const pc = computador({ navegador: navegador ?? null });
    await pc.aoInstalar({ reason: 'install' });
    assert.strictEqual(await pc.lingua(), esperada);
    assert.deepStrictEqual(pc.guardado, {});
  });
}

test('instala já bilíngue, com o navegador em inglês, e atualiza: continua em inglês', async () => {
  const pc = computador();
  await pc.aoInstalar({ reason: 'install' });
  await pc.aoInstalar({ reason: 'update', previousVersion: BILINGUE });
  await pc.aoInstalar({ reason: 'update', previousVersion: '5.10.1' });
  assert.strictEqual(await pc.lingua(), 'en');
  assert.deepStrictEqual(pc.guardado, {});
});

test('vem da versão logo antes da bilíngue: fica em português', async () => {
  const pc = computador();
  await pc.aoInstalar({ reason: 'update', previousVersion: '5.9.9' });
  assert.strictEqual(await pc.lingua(), 'pt');
  await pc.aoInstalar({ reason: 'update', previousVersion: BILINGUE });
  assert.strictEqual(await pc.lingua(), 'pt', 'a atualização seguinte não desfaz');
});

test('vem de uma antiga pulando várias: fica em português', async () => {
  const pc = computador();
  await pc.aoInstalar({ reason: 'update', previousVersion: '4.9' });
  assert.strictEqual(await pc.lingua(), 'pt');
});

test('previousVersion ausente: nada é gravado', async () => {
  const pc = computador();
  await pc.aoInstalar({ reason: 'update' });
  await pc.aoInstalar({ reason: 'chrome_update', previousVersion: '4.9' });
  await pc.aoInstalar(undefined);
  assert.deepStrictEqual(pc.guardado, {});
  assert.strictEqual(await pc.lingua(), 'en');
});

test('a mesma versão com menos números não conta como anterior', async () => {
  const pc = computador();
  await pc.aoInstalar({ reason: 'update', previousVersion: '5.10' });
  assert.deepStrictEqual(pc.guardado, {});
});

test('enquanto o inglês não está completo, todos ficam em português e nada é gravado', async () => {
  const pc = computador({ primeiraBilingue: null });
  await pc.aoInstalar({ reason: 'update', previousVersion: '4.9' });
  assert.strictEqual(await pc.lingua(), 'pt');
  assert.deepStrictEqual(pc.guardado, {});
});

test('valor guardado que não é uma das duas línguas não vale: segue o navegador', async () => {
  const pc = computador({ navegador: 'pt-BR' });
  pc.guardado[LinguaDaInterface.CHAVE] = 'xx';
  assert.strictEqual(await pc.lingua(), 'pt');
});

test('guarda que falha ao ler: segue o navegador', async () => {
  const lingua = LinguaDaInterface.criar({ primeiraBilingue: BILINGUE, navegador: () => 'en-US', area: { get: async () => { throw new Error('fechada'); } } });
  await lingua.carregar();
  assert.strictEqual(lingua.atual(), 'en');
});

test('a leitura que termina depois da atualização não apaga o português que ela gravou', async () => {
  let responder;
  const lingua = LinguaDaInterface.criar({
    primeiraBilingue: BILINGUE, navegador: () => 'en-US',
    area: { get: () => new Promise(resolver => { responder = resolver; }), set: async () => {} },
  });
  const lendo = lingua.carregar();
  await lingua.aoInstalar({ reason: 'update', previousVersion: '4.9' });
  responder({});
  await lendo;
  assert.strictEqual(lingua.atual(), 'pt');
});

test('a escolha nas Configurações vale já na primeira pintura da próxima página', async () => {
  const guardado = {};
  const area = { get: async () => ({ ...guardado }), set: async valores => { Object.assign(guardado, valores); } };
  const espelho = espelhoDe();
  const abrir = () => LinguaDaInterface.criar({ primeiraBilingue: BILINGUE, navegador: () => 'en-US', area, espelho });

  await abrir().escolher('pt');
  assert.strictEqual(abrir().atual(), 'pt', 'sem esperar a leitura');
  assert.strictEqual(abrir().escolha(), 'pt');
  assert.strictEqual(guardado[LinguaDaInterface.CHAVE], 'pt');

  await abrir().escolher(LinguaDaInterface.AUTOMATICA);
  assert.strictEqual(abrir().atual(), 'en');
  assert.strictEqual(abrir().escolha(), 'auto');
});

test('a guarda da extensão corrige o espelho velho da página, inclusive de volta para automática', async () => {
  const espelho = espelhoDe({ pm_lingua: 'pt' });
  const lingua = LinguaDaInterface.criar({ primeiraBilingue: BILINGUE, navegador: () => 'en-US', area: { get: async () => ({ pm_lingua: 'auto' }) }, espelho });
  assert.strictEqual(await lingua.carregar(), 'en');
  assert.strictEqual(espelho.valores.pm_lingua, 'auto');
});

test('com o inglês desligado, o espelho não vale', () => {
  const lingua = LinguaDaInterface.criar({ primeiraBilingue: null, navegador: () => 'en-US', area: {}, espelho: espelhoDe({ pm_lingua: 'en' }) });
  assert.strictEqual(lingua.atual(), 'pt');
  assert.strictEqual(lingua.bilingue, false);
});
