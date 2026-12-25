'use strict';

const assert = require('assert');

require('../lib/idioma.js');
require('../lib/trigramas-dos-idiomas.js');
const { IDIOMAS, idiomaDe, codigoDoIdioma, codigoDaFrase, idiomaAposEditar } = globalThis.PerpetualMiner;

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

assert.strictEqual(codigoDaFrase({ texto: 'Je ne sais pas.', idioma: 'Francês' }), 'fr');
assert.strictEqual(codigoDaFrase({ texto: 'Frase antiga' }), 'en');
assert.strictEqual(codigoDaFrase({ texto: 'Я улыбаюсь', idioma: 'Inglês' }), 'ru', 'a Frase em cirílico segue Russa');

const editada = (idioma, texto) => idiomaAposEditar({ idioma, texto: 'antes' }, texto);
assert.strictEqual(editada('Francês', 'Je ne sais plus.'), 'Francês', 'corrigir o texto não troca o Idioma guardado');
assert.strictEqual(editada('Japonês', '分からない。'), 'Japonês');
assert.strictEqual(editada('Francês', 'Я улыбаюсь'), 'Russo');
assert.strictEqual(editada('Russo', 'I smile'), 'Inglês');
assert.strictEqual(editada(undefined, 'I smile'), 'Inglês');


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
