'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');
const { montar, adiante, frases: frasesDoEnvio, situacoes, AJUSTES, Remessa } = require('./remessa_em_memoria.js');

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
  const [apagada, fica] = frasesDoEnvio(1, 2);
  mundo.doPainel.queExistem = async pedidas => pedidas.filter(f => f.id !== apagada.id);
  mundo.remessa.enviar([apagada]);
  await adiante();
  assert.deepStrictEqual(mundo.remessa.foto().envios.length, 0);
  mundo.remessa.enviar([apagada, fica]);
  await adiante();
  assert.deepStrictEqual(json(mundo.remessa.foto().envios.map(item => item.envio.ids)), [[fica.id]]);
});

const INGLESA = { id: 1, texto: 'hello' };
const RUSSAS = [{ id: 2, texto: 'привет' }, { id: 4, texto: 'спасибо' }];

async function envioComFrasesQueSomem(pedidas, opcoes) {
  const mundo = await montar(opcoes);
  const apagadas = new Set();
  const naoApagadas = lista => lista.filter(f => !apagadas.has(f.id));
  mundo.doPainel.frasesPorId = lista => naoApagadas(pedidas.filter(f => lista.includes(f.id)));
  mundo.doPainel.queExistem = async lista => naoApagadas(lista);
  return { ...mundo, apagar: (...lista) => lista.forEach(id => apagadas.add(id)) };
}

async function enviarEApagarDuranteOPrimeiroPedido(pedidas, idsApagados) {
  const mundo = await envioComFrasesQueSomem(pedidas);
  mundo.anki.responderSempre('/jobs', ({ jobId }) => {
    mundo.apagar(...idsApagados);
    mundo.anki.mudar(jobId, { status: 'queued', stage: 'queued', progress: {}, lastError: null });
    return { status: 201, texto: JSON.stringify({ jobId, status: 'queued' }) };
  });
  await mundo.remessa.enviar(pedidas);
  await adiante();
  return mundo;
}

const frasesDosPedidos = mundo => mundo.anki.corposDe('/jobs').map(corpo => [corpo.lang, corpo.entries.map(e => e.phraseId)]);
const idsAcompanhados = mundo => json(mundo.remessa.foto().envios.map(({ envio }) => [envio.lang, envio.ids]));

test('a única russa apagada enquanto o pedido em inglês espera resposta: nenhum pedido vazio sai e o Envio em russo deixa a remessa', async () => {
  const mundo = await enviarEApagarDuranteOPrimeiroPedido([INGLESA, RUSSAS[0]], [2]);
  assert.deepStrictEqual(frasesDosPedidos(mundo), [['en', [1]]]);
  assert.deepStrictEqual(idsAcompanhados(mundo), [['en', [1]]]);
  assert.deepStrictEqual(mundo.armazenamento.guardado().envios.map(e => e.lang), ['en']);
});

test('a russa apagada no meio do Envio sem aviso para esta aba também fica de fora: a conferência não confia só na lista da tela', async () => {
  const pedidas = [INGLESA, ...RUSSAS];
  const mundo = await envioComFrasesQueSomem(pedidas);
  mundo.doPainel.frasesPorId = lista => pedidas.filter(f => lista.includes(f.id));
  mundo.anki.responderSempre('/jobs', ({ jobId }) => {
    mundo.apagar(2);
    return { status: 201, texto: JSON.stringify({ jobId, status: 'queued' }) };
  });
  await mundo.remessa.enviar(pedidas);
  await adiante();
  assert.deepStrictEqual(frasesDosPedidos(mundo), [['en', [1]], ['ru', [4]]]);
});

test('uma de duas russas apagada enquanto o pedido em inglês espera resposta: o Envio em russo não conta a apagada como a que não entrou', async () => {
  const mundo = await enviarEApagarDuranteOPrimeiroPedido([INGLESA, ...RUSSAS], [2]);
  assert.deepStrictEqual(frasesDosPedidos(mundo), [['en', [1]], ['ru', [4]]]);
  assert.deepStrictEqual(idsAcompanhados(mundo), [['en', [1]], ['ru', [4]]]);
  mundo.anki.mudar('u1', { status: 'done', successfulPhraseIds: [1] });
  mundo.anki.mudar('u2', { status: 'done', successfulPhraseIds: [4] });
  await mundo.relogio.passar(2000);
  assert.deepStrictEqual(mundo.remessa.foto().idiomas.map(({ lang, total, falhas }) => [lang, total, falhas]), [['en', 1, 0], ['ru', 1, 0]]);
});

test('o Envio que não começou e ficou sem nenhuma Frase: tentar de novo encerra a remessa, sem pedido', async () => {
  let ajustesForaDoAr = true;
  const ajustes = { get en() { if (ajustesForaDoAr) throw new Error('sem preset'); return AJUSTES.en; } };
  const mundo = await envioComFrasesQueSomem([INGLESA], { ajustes });
  await mundo.remessa.enviar([INGLESA]);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naoComecou']]);
  ajustesForaDoAr = false;
  mundo.apagar(1);
  await mundo.remessa.tentarDeNovo(mundo.remessa.foto().envios[0].envio);
  await adiante();
  assertRemessaEncerrada(mundo);
});

test('a única Frase apagada logo depois da conferência: a remessa encerra, sem pedido', async () => {
  const mundo = await envioComFrasesQueSomem([INGLESA]);
  const conferir = mundo.doPainel.queExistem;
  mundo.doPainel.queExistem = async lista => {
    const existem = await conferir(lista);
    mundo.apagar(1);
    return existem;
  };
  await mundo.remessa.enviar([INGLESA]);
  await adiante();
  assertRemessaEncerrada(mundo);
});

test('se a conferência no meio do Envio falhar, vale a lista da tela e o Envio segue', async () => {
  const mundo = await envioComFrasesQueSomem([INGLESA]);
  let conferencias = 0;
  mundo.doPainel.queExistem = async lista => {
    conferencias += 1;
    if (conferencias > 1) throw new Error('armazenamento fora');
    return lista;
  };
  await mundo.remessa.enviar([INGLESA]);
  await adiante();
  assert.deepStrictEqual(frasesDosPedidos(mundo), [['en', [1]]]);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila']]);
});

function assertRemessaEncerrada(mundo) {
  assert.strictEqual(mundo.anki.pedidos('/jobs'), 0);
  assert.strictEqual(mundo.remessa.foto().ativa, false);
  assert.strictEqual(mundo.remessa.foto().fase, 'parada');
  assert.strictEqual(mundo.armazenamento.guardado(), undefined);
  assert.strictEqual(mundo.mudancas.at(-1)[0], Remessa.MUDANCA.ENCERROU);
}
