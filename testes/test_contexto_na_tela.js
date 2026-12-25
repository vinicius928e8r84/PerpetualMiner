'use strict';

const assert = require('assert');
const test = require('node:test');

test.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 25, 12, 0) });

let lingua = 'pt';
globalThis.PerpetualMiner = {
  LinguaDaInterface: { atual: () => lingua },
  CATALOGO_DA_VOZ: { 'PAI-11': { hoje: 'Hoje', ontem: 'Ontem', diasAtras: '{n} {n|dia|dias} atrás' } },
  CATALOGO_DA_VOZ_EM_INGLES: { 'PAI-11': { hoje: 'Today', ontem: 'Yesterday', diasAtras: '{n} {n|day|days} ago' } },
};
require('../lib/voz/texto.js');
require('../lib/contexto.js');
const { rotuloDoDia, haQuanto, diaEHora } = globalThis.PerpetualMiner.Contexto;

const MOSTRADO = {
  pt: { vinteDias: '20 dias atrás', ontem: 'Ontem', futura: '05/01/2027', haQuanto: '20 dias atrás', diaEHora: '20 dias atrás, 15:07' },
  en: { vinteDias: '20 days ago', ontem: 'Yesterday', futura: 'Jan 5, 2027', haQuanto: '20 days ago', diaEHora: '20 days ago, 15:07' },
};
const CINCO_DE_DEZEMBRO = new Date(2026, 11, 5, 15, 7).getTime();

for (const [qual, esperado] of Object.entries(MOSTRADO)) {
  test(`em ${qual}, a data guardada em dd/mm/aaaa é lida igual e só a exibição muda`, () => {
    lingua = qual;
    assert.deepStrictEqual({
      vinteDias: rotuloDoDia('05/12/2026'),
      ontem: rotuloDoDia('24/12/2026'),
      futura: rotuloDoDia('05/01/2027'),
      haQuanto: haQuanto(CINCO_DE_DEZEMBRO),
      diaEHora: diaEHora(CINCO_DE_DEZEMBRO),
    }, esperado);
    assert.strictEqual(rotuloDoDia('sem data'), 'sem data');
    assert.strictEqual(rotuloDoDia(undefined), '');
  });
}
