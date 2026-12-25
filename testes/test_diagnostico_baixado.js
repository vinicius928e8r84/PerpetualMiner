'use strict';

const assert = require('assert');
const { prepararAPagina, noComId, esperar } = require('./painel_de_mentira.js');

const { documento, raiz } = prepararAPagina();
raiz.Contexto = { haQuanto: quando => `há:${quando}` };
raiz.PedidoAoAnki = { pacoteDeDiagnostico: jobId => ({ jobId }) };
raiz.ConversaComOAnki = { pedir: async () => ({ ok: true, dados: { pacote: 1 } }) };
require('../painel/painel-anki-plano.js');
require('../painel/painel-anki-envios.js');

const criar = documento.createElement.bind(documento);
documento.createElement = tag => Object.assign(criar(tag), tag === 'a' ? { click() {} } : {});

const blobs = [];
globalThis.Blob = class { constructor(partes, opcoes) { Object.assign(this, { partes, opcoes }); } };
URL.createObjectURL = blob => { blobs.push(blob); return 'blob:1'; };
URL.revokeObjectURL = () => {};

noComId(documento, 'anki-custos-avancado-numeros');
noComId(documento, 'anki-diagnostico-falha');
const tabela = noComId(documento, 'anki-custos-diagnostico');
const botao = (texto, classe, aoClicar) => {
  const no = documento.createElement('button');
  no.addEventListener('click', aoClicar);
  return no;
};
raiz.EnviosNosCustos.usar({ estado: {}, desenhar: () => {}, apoio: { botao, dinheiro: String, nomeDoIdioma: lang => lang, CODIGO_DO_IDIOMA: {} } });

process.exitCode = 1;
(async () => {
  raiz.EnviosNosCustos.desenharAvancado([{ jobId: 'a', lang: 'en' }], {});
  tabela.querySelector('button').disparar('click');
  await esperar();
  assert.deepStrictEqual(blobs.map(blob => blob.opcoes), [{ type: 'application/json' }]);
  process.exitCode = 0;
  console.log('diagnóstico baixado tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
