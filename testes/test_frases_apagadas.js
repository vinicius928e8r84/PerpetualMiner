'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');
const { montar, adiante, frases: frasesDoEnvio } = require('./remessa_em_memoria.js');

const json = valor => JSON.parse(JSON.stringify(valor));
const AGORA = Date.now();
const frase = id => ({ id, texto: `frase ${id}`, contexto: { fonte: 'web' } });
const NO_COMPUTADOR = [3, 2, 1].map(frase);
const SO_NA_NUVEM = frase(4);

const areaDeMemoria = guardado => ({
  get: async pedido => json(pedido === null ? guardado : { ...pedido, ...guardado }),
  set: async valores => { Object.assign(guardado, valores); },
  remove: async chaves => { [].concat(chaves).forEach(chave => delete guardado[chave]); },
});

function abrir({ local = { frases: NO_COMPUTADOR }, sync = {}, falhaDoSync = null } = {}) {
  const contexto = vm.createContext({ console });
  contexto.globalThis = contexto;
  contexto.PerpetualMiner = {};
  for (const arquivo of ['lib/idioma.js', 'lib/contexto.js', 'lib/filtro-das-frases.js', 'lib/historico.js', 'painel/painel-frases-lista.js', 'painel/painel-frases-apagadas.js']) {
    vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto);
  }
  const { ListaDeFrases, FiltroDasFrases, FrasesApagadas } = contexto.PerpetualMiner;
  const lista = ListaDeFrases.criar({ historico: {}, filtrar: FiltroDasFrases.filtrarFrases });
  lista.carregou([SO_NA_NUVEM, ...NO_COMPUTADOR]);
  const areaDoSync = areaDeMemoria(sync);
  if (falhaDoSync) areaDoSync.get = async () => { throw falhaDoSync; };
  const apagadas = FrasesApagadas.criar({ armazenamento: { local: areaDeMemoria(local), sync: areaDoSync }, lista });
  const avisos = [];
  lista.assinar(tipo => avisos.push(tipo));
  return { lista, apagadas, avisos };
}

const ids = frases => json(frases.map(f => f.id));
const mudancaDasFrases = (oldValue, newValue) => ({ frases: { oldValue, newValue } });

test('a Frase que estava no valor antigo e não está no novo sai da tela e da seleção; a que só existe na nuvem fica', async () => {
  const { lista, apagadas } = abrir();
  lista.selecionarTodas();
  await apagadas.aoMudarOArmazenamento(mudancaDasFrases(NO_COMPUTADOR, [frase(3), frase(1)]), 'local');
  assert.deepStrictEqual(ids(lista.frases()), [4, 3, 1]);
  assert.strictEqual(lista.quantasSelecionadas(), 3);
});

test('apagar todas as do computador deixa na tela só a da nuvem, com ou sem valor novo no aviso', async () => {
  for (const novo of [[], undefined]) {
    const { lista, apagadas } = abrir();
    await apagadas.aoMudarOArmazenamento(mudancaDasFrases(NO_COMPUTADOR, novo), 'local');
    assert.deepStrictEqual(ids(lista.frases()), [4]);
  }
});

test('uma Frase nova, uma editada, a primeira lista gravada ou outra área não tiram nada nem redesenham', async () => {
  const { lista, apagadas, avisos } = abrir();
  await apagadas.aoMudarOArmazenamento(mudancaDasFrases(NO_COMPUTADOR, [frase(5), ...NO_COMPUTADOR]), 'local');
  await apagadas.aoMudarOArmazenamento(mudancaDasFrases(NO_COMPUTADOR, NO_COMPUTADOR.map(f => ({ ...f, texto: 'outro' }))), 'local');
  await apagadas.aoMudarOArmazenamento(mudancaDasFrases(undefined, NO_COMPUTADOR), 'local');
  await apagadas.aoMudarOArmazenamento(mudancaDasFrases(NO_COMPUTADOR, []), 'sync');
  assert.deepStrictEqual(ids(lista.frases()), [4, 3, 2, 1]);
  assert.deepStrictEqual(avisos, []);
});

test('a que só existe na nuvem sai quando outra aba a marca como apagada', async () => {
  const { lista, apagadas } = abrir({ local: { frases: NO_COMPUTADOR, pm_deleted_ids: ['4'] } });
  await apagadas.aoMudarOArmazenamento({ pm_deleted_ids: { oldValue: [], newValue: ['4'] } }, 'local');
  assert.deepStrictEqual(ids(lista.frases()), [3, 2, 1]);
});

test('antes do Envio, a apagada fica de fora e sai da tela; a do computador e a da nuvem sem marca seguem', async () => {
  const semMarca = abrir();
  assert.deepStrictEqual(ids(await semMarca.apagadas.queExistem(semMarca.lista.frases())), [4, 3, 2, 1]);
  assert.deepStrictEqual(semMarca.avisos, []);

  const { lista, apagadas } = abrir({ local: { frases: [frase(3), frase(1)] }, sync: { pm_del_4: AGORA, pm_del_2: AGORA, pm_del_1: AGORA } });
  assert.deepStrictEqual(ids(await apagadas.queExistem(lista.frases())), [3, 1]);
  assert.deepStrictEqual(ids(lista.frases()), [3, 1]);
});

test('com o sync do Chrome fora do ar, vale a marca deste computador', async () => {
  const { lista, apagadas } = abrir({ local: { frases: [frase(3), frase(1)], pm_deleted_ids: ['2'] }, falhaDoSync: new Error('sync fora') });
  assert.deepStrictEqual(ids(await apagadas.queExistem(lista.frases())), [4, 3, 1]);
});

test('o Envio leva só as que ainda existem; sem nenhuma, não começa', async () => {
  const mundo = await montar();
  mundo.doPainel.queExistem = async pedidas => pedidas.slice(1);
  const [apagada, fica] = frasesDoEnvio(1, 2);
  mundo.remessa.enviar([apagada]);
  await adiante();
  assert.deepStrictEqual(mundo.remessa.foto().envios.length, 0);
  mundo.remessa.enviar([apagada, fica]);
  await adiante();
  assert.deepStrictEqual(json(mundo.remessa.foto().envios.map(item => item.envio.ids)), [[fica.id]]);
});
