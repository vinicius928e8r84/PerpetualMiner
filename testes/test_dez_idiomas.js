'use strict';

const assert = require('assert');

require('../lib/idioma.js');
const { IDIOMAS, idiomaDe, codigoDoIdioma } = globalThis.PerpetualMiner;

const DEZ = {
  en: 'Inglês', ru: 'Russo', es: 'Espanhol', fr: 'Francês', ja: 'Japonês',
  de: 'Alemão', ko: 'Coreano', it: 'Italiano', zh: 'Chinês', pt: 'Português',
};

assert.deepStrictEqual(Object.values(IDIOMAS).sort(), Object.values(DEZ).sort());
for (const [codigo, nome] of Object.entries(DEZ)) {
  assert.strictEqual(idiomaDe(codigo), nome, codigo);
  assert.strictEqual(codigoDoIdioma(nome), codigo, nome);
}
assert.strictEqual(idiomaDe('xx'), 'Inglês');
assert.strictEqual(codigoDoIdioma(undefined), 'en', 'a Frase antiga sem Idioma é Inglês');


const opcoes = {};
global.Option = function Option(rotulo, valor) { return { rotulo, valor }; };
global.document = {
  getElementById: id => ({
    replaceChildren: (...filhas) => { opcoes[id] = filhas.map(f => f.valor); },
    addEventListener: () => {},
  }),
};
globalThis.PerpetualMiner.textoDaVoz = chave => chave;
globalThis.PerpetualMiner.Contexto = { nomeDaFonte: fonte => fonte };
require('../painel/painel-frases-filtros.js');
globalThis.PerpetualMiner.FrasesFiltros.iniciar({ lista: { fontesConferidas: () => [], criterio: () => ({ fonte: 'all' }) } });
assert.deepStrictEqual(opcoes['filtro-idioma'], ['all', 'Inglês', 'Russo'], 'a tela só oferece os Idiomas que o motor atende');

console.log('os dez idiomas: tudo certo');
