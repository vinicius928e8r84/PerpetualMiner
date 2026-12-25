'use strict';

const assert = require('assert');
const test = require('node:test');
const { criarMundo, novaFrase, textos, INICIO, MINUTO, HORA } = require('./computador_de_relogio_errado.js');
const { cenario, salvarFoto } = require('./apoio-do-historico.js');
const { PREFIXO_DO_TOMBSTONE } = require('../lib/sincronizacao.js');

const emTodoLugar = (...nomes) => ({ naTela: nomes, nesteComputador: nomes, naNuvem: nomes });

const PRIMEIRA = novaFrase(INICIO + HORA, 'primeira');
const ID_DA_APAGADA = PRIMEIRA.id + 1;

test('01 relógio que volta ao certo: a Frase minerada depois de apagar a última não some', async () => {
  const mundo = criarMundo();
  const pc = mundo.computador({ desvio: 10 * MINUTO });
  await pc.minerar('primeira');
  pc.desvio = 0;
  await pc.minerar('errada');
  await pc.abrirOPainel();
  const apagada = await pc.apagar('errada');
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.notStrictEqual(nova.id, apagada, 'a Frase nova ganhou o id da apagada');
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova', 'primeira'));
});

test('02 o mesmo, minerando e abrindo o Painel cinco vezes: as cinco Frases ficam', async () => {
  const mundo = criarMundo();
  const pc = mundo.computador({ desvio: HORA });
  await pc.minerar('primeira');
  pc.desvio = 0;
  await pc.minerar('errada');
  await pc.abrirOPainel();
  await pc.apagar('errada');
  for (const n of [1, 2, 3, 4, 5]) {
    await pc.minerar(`nova ${n}`);
    await pc.abrirOPainel();
  }
  assert.deepStrictEqual(mundo.naNuvem(), ['nova 1', 'nova 2', 'nova 3', 'nova 4', 'nova 5', 'primeira']);
});

test('depois de Apagar tudo e de o relógio voltar, o id novo passa do maior apagado', async () => {
  const mundo = criarMundo();
  const pc = mundo.computador({ desvio: HORA });
  await pc.minerar('uma');
  await pc.minerar('outra');
  await pc.abrirOPainel();
  const apagadas = await pc.apagarTudo();
  pc.desvio = 0;
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.ok(nova.id > Math.max(...apagadas), `${nova.id} não passa de ${Math.max(...apagadas)}`);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova'));
});

test('Apagar tudo sem rede, com uma Frase do computador adiantado: a minerada depois não vai junto', async () => {
  const mundo = criarMundo();
  await mundo.computador({ desvio: 3 * HORA }).minerar('do adiantado');
  const pc = mundo.computador();
  await pc.abrirOPainel();
  mundo.comRede = false;
  const [doAdiantado] = await pc.apagarTudo();
  mundo.comRede = true;
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.ok(nova.id > doAdiantado, `${nova.id} não passa de ${doAdiantado}`);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova'));
});

test('depois do Apagar tudo, este computador e o que voltou à hora certa não dão o mesmo id', async () => {
  const mundo = criarMundo();
  const adiantado = mundo.computador({ desvio: 3 * HORA });
  await adiantado.minerar('do adiantado');
  adiantado.desvio = 0;
  const pc = mundo.computador();
  await pc.abrirOPainel();
  await pc.apagarTudo();
  const ids = [await adiantado.minerar('de lá'), await pc.minerar('daqui')].map(f => f.id);
  assert.notStrictEqual(ids[0], ids[1]);
  assert.deepStrictEqual(mundo.naNuvem(), ['daqui', 'de lá']);
});

const COMO_A_DO_FUTURO_FOI_APAGADA = [
  ['por Apagar tudo', pc => pc.apagarTudo()],
  ['sozinha', pc => pc.apagar('do futuro')],
];

for (const [como, apagarADoFuturo] of COMO_A_DO_FUTURO_FOI_APAGADA) {
  test(`Apagar tudo sem rede, com a Frase do futuro já apagada ${como}: a que o outro computador minera depois fica`, async () => {
    const mundo = criarMundo();
    const [A, B] = [mundo.computador({ desvio: 3 * HORA }), mundo.computador()];
    await A.minerar('do futuro');
    A.desvio = 0;
    await A.abrirOPainel();
    await apagarADoFuturo(A);
    await A.minerar('mais uma');
    await A.abrirOPainel();
    mundo.comRede = false;
    await A.apagarTudo();
    mundo.comRede = true;
    await B.minerar('do B');
    await A.abrirOPainel();
    await B.abrirOPainel();
    assert.deepStrictEqual(mundo.tudoDe(B), emTodoLugar('do B'));
    assert.deepStrictEqual(textos(A.tela), ['do B']);
  });
}

test('apagar a Frase de maior id logo depois de atualizar não libera o id dela', async () => {
  const mundo = criarMundo();
  const pc = mundo.computador({ local: { frases: [novaFrase(ID_DA_APAGADA, 'errada'), PRIMEIRA] } });
  await pc.abrirOPainel();
  await pc.apagar('errada');
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.ok(nova.id > ID_DA_APAGADA);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova', 'primeira'));
});

const ONDE_A_APAGADA_ERA_CONHECIDA = [
  ['no chrome.storage.sync', { sync: { [`${PREFIXO_DO_TOMBSTONE}${ID_DA_APAGADA}`]: INICIO } }],
  ['na lista para apagar da Nuvem', { local: { pm_deleted_ids: [String(ID_DA_APAGADA)] } }],
  ['na lista de marcas a regravar', { local: { pm_tombstone_pendente: [String(ID_DA_APAGADA)] } }],
];

for (const [onde, { local = {}, sync = {} }] of ONDE_A_APAGADA_ERA_CONHECIDA) {
  test(`primeira mineração depois de atualizar, com a apagada ${onde}: o id dela não volta`, async () => {
    const mundo = criarMundo();
    const pc = mundo.computador({ local: { frases: [PRIMEIRA], ...local }, sync });
    const nova = await pc.minerar('nova');
    await pc.abrirOPainel();
    assert.ok(nova.id > ID_DA_APAGADA);
    assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova', 'primeira'));
  });
}

test('Apagar tudo pendente de antes de atualizar, feito com o relógio adiantado: a minerada depois não vai junto', async () => {
  const mundo = criarMundo();
  const contada = novaFrase(INICIO - MINUTO, 'contada');
  await mundo.nuvem.gravarFrase(contada);
  const corte = INICIO + HORA;
  const pc = mundo.computador({
    local: {
      frases: [],
      pm_listas_pendentes_uid: mundo.nuvem.uid,
      pm_deleted_ids: [String(contada.id)],
      pm_tombstone_pendente: [String(contada.id)],
      pm_apagar_tudo: { uid: mundo.nuvem.uid, ate: corte },
    },
    sync: { [`${PREFIXO_DO_TOMBSTONE}${contada.id}`]: corte },
  });
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.ok(nova.id > corte, `${nova.id} não passa de ${corte}`);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova'));
});

test('sem Conta, a apagada de antes da atualização também conta', async () => {
  const mundo = criarMundo();
  const pc = mundo.computador({ comConta: false, local: { frases: [PRIMEIRA], pm_deleted_ids: [String(ID_DA_APAGADA)] } });
  const nova = await pc.minerar('nova');
  assert.ok(nova.id > ID_DA_APAGADA);
  assert.deepStrictEqual(pc.local.frases, [nova, PRIMEIRA]);
});

test('a apagada que só a Nuvem conhece conta depois de o Painel abrir', async () => {
  const mundo = criarMundo();
  await mundo.nuvem.gravarTombstones([String(ID_DA_APAGADA)], INICIO);
  const pc = mundo.computador({ local: { frases: [PRIMEIRA] } });
  await pc.abrirOPainel();
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.ok(nova.id > ID_DA_APAGADA);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('nova', 'primeira'));
});

test('a apagada que só a Nuvem conhece conta ao atualizar a extensão, sem abrir o Painel', async () => {
  const doFuturo = novaFrase(Date.now() + HORA, 'primeira');
  const mundo = criarMundo();
  await mundo.nuvem.gravarTombstones([String(doFuturo.id + 1)], Date.now());
  const { sw, dados } = cenario([doFuturo]);
  sw.nuvemDaConta = async () => mundo.nuvem;
  await sw.aoInstalar({ reason: 'update', previousVersion: '4.9' });
  await salvarFoto(sw, 'nova');
  assert.deepStrictEqual(dados.frases[1], doFuturo);
  assert.ok(dados.frases[0].id > doFuturo.id + 1);
});

test('com o armazenamento cheio, o Painel ainda abre com as Frases da Nuvem', async () => {
  const mundo = criarMundo();
  await mundo.nuvem.gravarFrase(PRIMEIRA);
  const pc = mundo.computador();
  pc.encherOArmazenamento();
  await pc.abrirOPainel();
  assert.deepStrictEqual(mundo.tudoDe(pc), { naTela: ['primeira'], nesteComputador: [], naNuvem: ['primeira'] });
});

test('atualizar sem rede não impede minerar', async () => {
  const antiga = novaFrase(Date.now() + HORA, 'primeira');
  const { sw, dados } = cenario([antiga]);
  sw.nuvemDaConta = async () => { throw new TypeError('Failed to fetch'); };
  await sw.aoInstalar({ reason: 'update', previousVersion: '4.9' });
  await salvarFoto(sw, 'nova');
  assert.deepStrictEqual(dados.frases.map(f => f.id), [antiga.id + 1, antiga.id]);
});

test('quem atualiza com o relógio certo continua com todas as Frases e com o id do relógio', async () => {
  const mundo = criarMundo();
  const antigas = [
    { ...novaFrase(INICIO - HORA, 'enviada'), status: 'exported', keywords: ['barely@2'] },
    novaFrase(INICIO - 2 * HORA, 'antiga'),
  ];
  const pc = mundo.computador({
    local: { frases: antigas, pm_deleted_ids: [String(INICIO - 3 * HORA)] },
    sync: { [`${PREFIXO_DO_TOMBSTONE}${INICIO - 3 * HORA}`]: INICIO - 2 * HORA },
  });
  const nova = await pc.minerar('nova');
  await pc.abrirOPainel();
  assert.strictEqual(nova.id, INICIO + MINUTO);
  assert.deepStrictEqual(pc.local.frases, [nova, ...antigas]);
  assert.deepStrictEqual(mundo.tudoDe(pc), emTodoLugar('antiga', 'enviada', 'nova'));
});

test('dois computadores que atualizam com a mesma apagada no futuro não dão o mesmo id', async t => {
  const mundo = criarMundo();
  await mundo.nuvem.gravarTombstones([String(ID_DA_APAGADA)], INICIO);
  const [A, B] = [mundo.computador(), mundo.computador()];
  for (const pc of [A, B]) await pc.abrirOPainel();
  const ids = [await A.minerar('do A'), await B.minerar('do B')].map(f => f.id);
  t.diagnostic(`ids ${ids.join(' e ')}`);
  assert.notStrictEqual(ids[0], ids[1]);
  assert.deepStrictEqual(mundo.naNuvem(), ['do A', 'do B']);
});

test('as Frases do outro computador adiantado, vivas ou apagadas, não levam este para o futuro', async () => {
  const mundo = criarMundo();
  const adiantado = mundo.computador({ desvio: 3 * HORA });
  const certo = mundo.computador();
  await certo.abrirOPainel();
  await adiantado.minerar('fica');
  await adiantado.minerar('sai');
  await adiantado.abrirOPainel();
  await adiantado.apagar('sai');
  await certo.abrirOPainel();
  const nova = await certo.minerar('nova');
  await certo.abrirOPainel();
  assert.strictEqual(nova.id, mundo.tempo - MINUTO);
  assert.deepStrictEqual(mundo.naNuvem(), ['fica', 'nova']);
});
