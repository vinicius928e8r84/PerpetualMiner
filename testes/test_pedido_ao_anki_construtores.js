'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/pedido-ao-anki.js');
const { PedidoAoAnki, ConversaComOAnki } = globalThis.PerpetualMiner;

const ARGUMENTOS_QUE_NAO_VIRAM_PEDIDO = {
  conferirOPareamento: [[1, 'desafio'], ['cliente', 1]],
  previaDoCartao: [[1, 'avancado'], ['en', 1]],
  previaDaNota: [[1], ['']],
  abrirNoAnki: [[1], ['']],
  abrirComOComputador: [['sim']],
  escolherOPerfil: [[1], ['']],
  chaveDaOpenAI: [[undefined]],
  trocarAFrente: [[1, 'word'], ['en', 1]],
  criarEnvio: [[{ jobId: 1 }], [{ jobId: '' }]],
  ouvirAVoz: [['en', 'outro']],
  definirOTeto: [['5'], [0], [-1]],
};

for (const [construtor, listas] of Object.entries(ARGUMENTOS_QUE_NAO_VIRAM_PEDIDO)) {
  for (const argumentos of listas) {
    assert.throws(() => PedidoAoAnki[construtor](...argumentos), new RegExp(construtor), `${construtor}(${JSON.stringify(argumentos)})`);
  }
}
assert.deepStrictEqual(PedidoAoAnki.definirOTeto(0.5).corpo, { limitUsd: 0.5 }, 'um teto de menos de um dólar vale');

const BARALHOS = [{ deckName: 'Inglês', lang: 'en' }];
assert.deepStrictEqual(PedidoAoAnki.estatisticas(BARALHOS).corpo, { decks: BARALHOS });
assert.deepStrictEqual(PedidoAoAnki.estatisticas(BARALHOS, { deNovo: false }).corpo, { decks: BARALHOS });
assert.deepStrictEqual(PedidoAoAnki.estatisticas(BARALHOS, { deNovo: true }).corpo, { decks: BARALHOS, refresh: true });
assert.deepStrictEqual(PedidoAoAnki.estatisticas(BARALHOS, { deNovo: true, abrirOAnki: true }).corpo, { decks: BARALHOS, refresh: true, launch: true });
assert.throws(() => PedidoAoAnki.estatisticas(BARALHOS, { abrirOAnki: true }), /sem exemplo no contrato/);

assert.deepStrictEqual(PedidoAoAnki.previaDoCartao('en', 'avancado').corpo, { lang: 'en', nivel: 'avancado' });
assert.deepStrictEqual(PedidoAoAnki.previaDoCartao('en', 'avancado', 'Meu tipo').corpo, { lang: 'en', nivel: 'avancado', tipoProprio: 'Meu tipo' });

const ENVIO = { jobId: 'j1', lang: 'en', deckName: 'Inglês', imageSource: 'none', tts: 'off', entries: [] };
assert.deepStrictEqual(PedidoAoAnki.criarEnvio(ENVIO).corpo, ENVIO, 'o que a pessoa não escolheu não vai');
const ESCOLHIDOS = { nivel: 'avancado', tipoProprio: 'Meu tipo', teste: true, conta: 'uid' };
assert.deepStrictEqual(PedidoAoAnki.criarEnvio({ ...ENVIO, ...ESCOLHIDOS }).corpo, { ...ENVIO, ...ESCOLHIDOS });

// Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
let terminou = false;
process.on('exit', () => {
  if (terminou) return;
  console.error('o teste parou no meio: uma promessa nunca resolveu');
  process.exitCode = 1;
});

async function oTransporteDeVerdadeSemAssinatura() {
  const idas = [];
  globalThis.fetch = async (url, opcoes) => {
    idas.push({ url, opcoes });
    return new Response('{"ok":true}', { status: 200 });
  };
  const prazos = [];
  const comPrazo = AbortSignal.timeout.bind(AbortSignal);
  AbortSignal.timeout = ms => { prazos.push(ms); return comPrazo(ms); };
  try {
    assert.deepStrictEqual(await ConversaComOAnki.pedir(PedidoAoAnki.saude()), { ok: true, status: 200, dados: { ok: true } });
  } finally {
    AbortSignal.timeout = comPrazo;
  }
  assert.strictEqual(idas[0].url, `${ConversaComOAnki.ENDERECO}/health`);
  assert.deepStrictEqual(prazos, [ConversaComOAnki.PRAZO_PADRAO_MS]);
  assert.ok(idas[0].opcoes.signal instanceof AbortSignal, 'o pedido sai com o prazo');
}

oTransporteDeVerdadeSemAssinatura().then(
  () => {
    terminou = true;
    console.log('test_pedido_ao_anki_construtores: ok');
  },
  erro => {
    console.error(erro);
    process.exit(1);
  },
);
