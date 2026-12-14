'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/ajustes-de-envio.js');
require('../lib/quiz-de-nivel.js');
require('../lib/voz-do-google.js');
const { VozDoGoogle, QuizDeNivel } = globalThis.PerpetualMiner;

const FRASE = 'Could you tell me where the nearest pharmacy is?';
const MP3 = Buffer.from('mp3-de-mentira').toString('base64');
const linhaDoAudio = audio => JSON.stringify([['wrb.fr', 'jQ1olc', JSON.stringify([audio]), null, null, null, 'generic']]);
const respostaDoGoogle = audio => `)]}'\n\n${linhaDoAudio(audio).length}\n${linhaDoAudio(audio)}\n25\n[["di",10],["af.httprm",9,"-1",1]]\n`;

function buscaQue(resposta) {
  const pedidos = [];
  const buscar = async (endereco, opcoes) => {
    pedidos.push({ endereco, opcoes });
    if (resposta instanceof Error) throw resposta;
    return resposta;
  };
  return { buscar, pedidos };
}

const aceita = texto => ({ ok: true, status: 200, text: async () => texto });
const recusa = status => ({ ok: false, status, text: async () => '' });

async function pede(pedido, resposta) {
  const { buscar, pedidos } = buscaQue(resposta);
  return { desfecho: await VozDoGoogle.falar(pedido, { buscar }), pedidos };
}

async function aFalaVoltaComoOAudioDoGoogleNoIdiomaENoSotaquePedidos() {
  const { desfecho, pedidos } = await pede({ lang: 'en', sotaque: 'co.uk', texto: FRASE }, aceita(respostaDoGoogle(MP3)));
  assert.deepStrictEqual(desfecho, { ok: true, audio: MP3 });
  assert.strictEqual(pedidos.length, 1);
  const { endereco, opcoes } = pedidos[0];
  assert.strictEqual(endereco, 'https://translate.google.co.uk/_/TranslateWebserverUi/data/batchexecute');
  assert.strictEqual(opcoes.method, 'POST');
  assert.strictEqual(opcoes.credentials, 'omit');
  const rpc = JSON.parse(decodeURIComponent(opcoes.body.match(/^f\.req=([^&]*)&$/)[1]));
  assert.deepStrictEqual(rpc, [[['jQ1olc', JSON.stringify([FRASE, 'en', null, 'null']), null, 'generic']]]);
}

async function oRussoESaDitoEmRusso() {
  const frase = 'Завтра мы поедем к бабушке на поезде.';
  const { desfecho, pedidos } = await pede({ lang: 'ru', sotaque: 'ru', texto: frase }, aceita(respostaDoGoogle(MP3)));
  assert.strictEqual(desfecho.ok, true);
  assert.ok(pedidos[0].endereco.startsWith('https://translate.google.ru/'));
  assert.strictEqual(JSON.parse(JSON.parse(decodeURIComponent(pedidos[0].opcoes.body.slice(6, -1)))[0][0][1])[1], 'ru');
}

async function umPedidoQueNaoServeNaoVaiAoGoogle() {
  const bons = { lang: 'en', sotaque: 'com', texto: FRASE };
  const ruins = [
    { sotaque: 'evil.example/x' }, { sotaque: 'evil.example' }, { sotaque: 'COM' }, { sotaque: 'co.uk.evil' }, { sotaque: '' }, { sotaque: 'com/../x' }, { sotaque: 'com@evil.test' }, { sotaque: null }, { sotaque: 7 },
    { lang: 'fr' }, { lang: ['en'] }, { texto: '' }, { texto: '   ' }, { texto: 7 }, { texto: null }, { texto: 'a'.repeat(VozDoGoogle.LIMITE_DA_FALA + 1) },
  ];
  for (const ruim of ruins) {
    const { desfecho, pedidos } = await pede({ ...bons, ...ruim }, aceita(respostaDoGoogle(MP3)));
    assert.deepStrictEqual([desfecho, pedidos.length], [{ ok: false, codigo: 'invalid_request' }, 0], JSON.stringify(ruim));
  }
  const noLimite = await pede({ ...bons, texto: 'a'.repeat(VozDoGoogle.LIMITE_DA_FALA) }, aceita(respostaDoGoogle(MP3)));
  assert.strictEqual(noLimite.desfecho.ok, true);
}

async function oQueDeuErradoVoltaComOCodigoDoGoogle() {
  const pedido = { lang: 'en', sotaque: 'com', texto: FRASE };
  const casos = [
    ['o Google recusa o pedido', recusa(400), 'tts_rejected'],
    ['o Google está fora do ar', recusa(503), 'tts_unreachable'],
    ['o Google pede calma', recusa(429), 'tts_unreachable'],
    ['sem rede', new TypeError('Failed to fetch'), 'tts_unreachable'],
    ['o corpo não chega', { ok: true, status: 200, text: async () => { throw new TypeError('corpo cortado'); } }, 'tts_unreachable'],
    ['resposta sem a linha do áudio', aceita(')]}\'\n\n20\n[["di",12],["af.httprm",12,"x",1]]\n'), 'tts_empty'],
    ['áudio vazio', aceita(respostaDoGoogle('')), 'tts_empty'],
    ['áudio que não é base64', aceita(respostaDoGoogle('###')), 'tts_empty'],
  ];
  for (const [nome, resposta, codigo] of casos) {
    const { desfecho } = await pede(pedido, resposta);
    assert.deepStrictEqual(desfecho, { ok: false, codigo }, nome);
  }
}

function todaFalaDoQuizCabeNoPedidoDireto() {
  for (const perguntas of Object.values(QuizDeNivel.PERGUNTAS)) {
    for (const { texto } of perguntas.escuta) assert.ok(texto.length <= VozDoGoogle.LIMITE_DA_FALA, texto);
  }
}

(async () => {
  await aFalaVoltaComoOAudioDoGoogleNoIdiomaENoSotaquePedidos();
  await oRussoESaDitoEmRusso();
  await umPedidoQueNaoServeNaoVaiAoGoogle();
  await oQueDeuErradoVoltaComOCodigoDoGoogle();
  todaFalaDoQuizCabeNoPedidoDireto();
  console.log('voz do google tests passed');
})();
