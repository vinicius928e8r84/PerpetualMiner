'use strict';

const assert = require('assert');
const test = require('node:test');
const { montar, adiante, frases, situacoes, gravadoDe, idsGravados, json } = require('./remessa_em_memoria.js');
require('../lib/apagar-frases-pendente.js');
const { ApagarFrasesPendente } = globalThis.PerpetualMiner;

const APAGAR = '/jobs/apagar-frases';
const SO_A_MARCA = { envios: [], apagarFrases: true };
const COM_A_MARCA = { guardado: SO_A_MARCA, retomar: false };
const SEM_REDE = () => { throw new TypeError('Failed to fetch'); };

function portao() {
  let abrir;
  const aberto = new Promise(resolve => { abrir = resolve; });
  return { abrir, aberto };
}

const nadaASegurar = async () => {};

function serviceWorkerDe({ armazenamento, anki }, { antesDeGravar = nadaASegurar, antesDePedir = nadaASegurar } = {}) {
  const local = {
    get: armazenamento.get,
    set: async valores => { await antesDeGravar(); return armazenamento.set(valores); },
    remove: async chave => { await antesDeGravar(); return armazenamento.remove(chave); },
  };
  const conversa = { pedir: async pedido => { await antesDePedir(); return anki.conversa.pedir(pedido); } };
  const alarms = { get: async () => undefined, create: async () => {}, clear: async () => true };
  return ApagarFrasesPendente.criar({ chrome: { storage: { local }, alarms }, conversa });
}

function conexaoQueApaga({ anki }) {
  anki.responderSempre(APAGAR, () => {
    for (const id of anki.envios()) anki.mudar(id, { status: 'failed', wiped: true, lastError: 'frases_apagadas' });
    return json(200, { ok: true });
  });
}

const pedidosDeEscrita = ({ anki }) => anki.todosOsPedidos().filter(caminho => caminho === APAGAR || caminho === '/jobs');

async function enviarEnquantoOServiceWorkerEspera(segurar) {
  const mundo = await montar(COM_A_MARCA);
  conexaoQueApaga(mundo);
  const { abrir, aberto } = portao();
  const conferindo = serviceWorkerDe(mundo, { [segurar]: () => aberto }).conferir();
  await adiante();
  const enviando = mundo.remessa.enviar(frases(1));
  await adiante();
  abrir();
  await Promise.all([conferindo, enviando]);
  await mundo.relogio.passar(2000);
  return mundo;
}

test('a confirmação do service worker não apaga o registro do Envio que o Painel cria ao mesmo tempo (#1282)', async () => {
  const mundo = await enviarEnquantoOServiceWorkerEspera('antesDeGravar');
  assert.deepStrictEqual(idsGravados(mundo), [['u1', 'u1']]);
  assert.strictEqual(gravadoDe(mundo).apagarFrases, undefined);
});

test('o pedido atrasado do service worker não apaga as Frases do Envio novo (#1279)', async () => {
  const mundo = await enviarEnquantoOServiceWorkerEspera('antesDePedir');
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila']]);
});

test('o pedido repetido pelo alarme, depois de o do Painel falhar, não apaga as Frases do Envio novo (#1279)', async () => {
  const mundo = await montar(COM_A_MARCA);
  mundo.anki.responderSempre(APAGAR, SEM_REDE);
  const confirmou = await mundo.remessa.apagarAsFrases();
  conexaoQueApaga(mundo);
  await mundo.remessa.enviar(frases(1));
  await adiante();
  await serviceWorkerDe(mundo).conferir();
  await mundo.relogio.passar(2000);
  assert.deepStrictEqual({ confirmou, envios: situacoes(mundo) }, { confirmou: false, envios: [['u1', 'naFila']] });
});

test('a limpeza que falha segura o Envio novo, que diz que não começou, e o Tentar de novo limpa antes de criar', async () => {
  const mundo = await montar(COM_A_MARCA);
  mundo.anki.responderSempre(APAGAR, SEM_REDE);
  await mundo.remessa.enviar(frases(1));
  assert.deepStrictEqual(pedidosDeEscrita(mundo), [APAGAR]);
  const [{ envio }] = mundo.remessa.foto().envios;
  assert.strictEqual(envio.falhaAoCriar.semResposta, true);
  assert.match(envio.falhaAoCriar.causa, /^POST \/jobs\/apagar-frases → /);
  assert.strictEqual(gravadoDe(mundo).apagarFrases, true);

  conexaoQueApaga(mundo);
  await mundo.remessa.tentarDeNovo(envio);
  await mundo.relogio.passar(2000);
  assert.deepStrictEqual(pedidosDeEscrita(mundo), [APAGAR, APAGAR, '/jobs']);
  assert.deepStrictEqual(situacoes(mundo), [['u1', 'naFila']]);
});

test('a limpeza pendente ainda apaga todos os Envios de antes dela, mesmo com um Envio novo a caminho', async () => {
  const mundo = await montar({ retomar: false });
  conexaoQueApaga(mundo);
  await mundo.remessa.enviar(frases(1, 2));
  assert.deepStrictEqual(mundo.anki.envios(), ['u1', 'u2']);
  await mundo.remessa.esquecer();
  await mundo.remessa.enviar(frases(3));
  const { jobs } = (await mundo.anki.conversa.pedir(globalThis.PerpetualMiner.PedidoAoAnki.listarEnvios())).dados;
  assert.deepStrictEqual(jobs.map(({ jobId, state }) => [jobId, Boolean(state.wiped)]), [['u1', true], ['u2', true], ['u3', false]]);
});

test('o Apagar tudo de outra aba, enquanto o Envio espera a limpeza, impede que ele seja criado', async () => {
  const mundo = await montar(COM_A_MARCA);
  conexaoQueApaga(mundo);
  const { abrir, aberto } = portao();
  const conferindo = serviceWorkerDe(mundo, { antesDePedir: () => aberto }).conferir();
  await adiante();
  const enviando = mundo.remessa.enviar(frases(1));
  await adiante();
  mundo.remessa.aoMudarOArmazenamento({ pm_envio: { newValue: SO_A_MARCA } }, 'local');
  abrir();
  await Promise.all([conferindo, enviando]);
  assert.deepStrictEqual(mundo.anki.envios(), []);
});

test('o primeiro Envio das Boas-vindas também limpa antes de ser criado', async () => {
  const mundo = await montar(COM_A_MARCA);
  conexaoQueApaga(mundo);
  const { EnvioAcompanhado, LimpezaPendente } = globalThis.PerpetualMiner;
  const naVezDeCriar = LimpezaPendente?.criar({ armazenamento: mundo.armazenamento, conversa: mundo.anki.conversa }).depoisDeLimpar;
  const corpo = { jobId: 'b1', lang: 'en', deckName: 'EN', imageSource: 'openverse', entries: [{ phraseId: 1, line: 'linha 1' }] };
  const envio = EnvioAcompanhado.acompanhar(corpo, { conversa: mundo.anki.conversa, esperar: () => new Promise(() => {}), naVezDeCriar });
  assert.deepStrictEqual(await envio.criar(), { ok: true });
  assert.deepStrictEqual(pedidosDeEscrita(mundo), [APAGAR, '/jobs']);
  assert.strictEqual(gravadoDe(mundo), undefined);

  await mundo.remessa.esquecer();
  mundo.anki.responderSempre(APAGAR, SEM_REDE);
  mundo.anki.limparOsPedidos();
  assert.strictEqual((await envio.criar()).semResposta, true);
  assert.deepStrictEqual(pedidosDeEscrita(mundo), [APAGAR]);
});
