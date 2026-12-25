'use strict';

const assert = require('assert');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');

const catalogo = carregarCatalogo();
require('../lib/voz/catalogo-comeco-anki.js');
const idsAntigos = Object.keys(catalogo);
require('../lib/voz/catalogo-comeco-reabrir.js');
require('../lib/voz/texto.js');
require('../painel/painel-comeco-anki-estado.js');
const Base = globalThis.PerpetualMiner.ComecoDoAnkiEstado;
require('../painel/painel-comeco-anki-reabrir.js');

const { textoDaVoz, ComecoDoAnkiEstado: Estado } = globalThis.PerpetualMiner;

assert.deepStrictEqual(Object.keys(catalogo).filter(id => !idsAntigos.includes(id)), ['CAN-03']);

const BASE = { situacao: 'desligada', pareamento: null, jaConectou: false, ligou: false, passo: 'reabrir', semResposta: false, sistema: 'windows' };
const REABRIR = 'O Anki já estava aberto? Depois do Sim, feche e abra de novo. Eu percebo sozinho.';

const baixou = Estado.telaDe(BASE);
assert.strictEqual(textoDaVoz(baixou.frase), 'Abra o arquivo baixado e clique em Sim.');
assert.strictEqual(textoDaVoz(baixou.apoio), REABRIR);
assert.deepStrictEqual([baixou.momento, baixou.arquivo, baixou.botoes], ['reabrir', 'codigo', []]);

const demorou = Estado.telaDe({ ...BASE, semResposta: true });
assert.strictEqual(textoDaVoz(demorou.frase), 'Ainda não achei o Anki. Ele está aberto?');
assert.strictEqual(textoDaVoz(demorou.apoio), REABRIR, 'o aviso de reabrir não some quando demora');

const iguais = [
  { situacao: 'conectando' }, { ligou: true }, { jaConectou: true }, { jaConectou: true, semResposta: true },
  { passo: 'baixar' }, { passo: 'abrir' }, { passo: 'arquivo' },
  ...['a_parear', 'pareada', 'nao_confirmada', 'antiga'].map(pareamento => ({ situacao: 'ligada', pareamento })),
];
for (const mudanca of iguais) {
  const estado = { ...BASE, ...mudanca };
  assert.deepStrictEqual(Estado.telaDe(estado), Base.telaDe(estado), `não muda ${JSON.stringify(mudanca)}`);
}
for (const nome of ['sistemaDe', 'depoisDe', 'falhaDe']) assert.strictEqual(Estado[nome], Base[nome]);

console.log('ok: depois de baixar, abrir o arquivo e reabrir o Anki');
