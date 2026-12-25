'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const contexto = vm.createContext({ Intl });
contexto.globalThis = contexto;
contexto.PerpetualMiner = {
  CATALOGO_DA_VOZ: {
    'T-01': 'Sem campo',
    'T-02': 'Olá, {nome}!',
    'T-03': '{n} {n|foto|fotos} na fila',
    'T-04': { titulo: 'Total: {total}', sem: { fundo: 'Fundo {n|um|muitos}' } },
  },
};
vm.runInContext(fs.readFileSync('lib/voz/texto.js', 'utf8'), contexto);
const { textoDaVoz } = contexto.PerpetualMiner;
const erroDe = (id, valores) => {
  try {
    textoDaVoz(id, valores);
  } catch (erro) {
    return erro.message;
  }
  return null;
};

assert.strictEqual(textoDaVoz('T-01'), 'Sem campo');
assert.strictEqual(textoDaVoz('T-02', { nome: 'Ana' }), 'Olá, Ana!');
assert.strictEqual(textoDaVoz('T-02', { nome: 0 }), 'Olá, 0!');
assert.strictEqual(textoDaVoz('T-02', { nome: false }), 'Olá, false!');
assert.strictEqual(textoDaVoz('T-02', { nome: '' }), 'Olá, !');
assert.strictEqual(textoDaVoz('T-04.titulo', { total: 1234567 }), 'Total: 1.234.567');
assert.strictEqual(textoDaVoz('T-04.titulo', { total: 1234.5 }), 'Total: 1.234,5');

assert.strictEqual(textoDaVoz('T-03', { n: 1 }), '1 foto na fila');
assert.strictEqual(textoDaVoz('T-03', { n: -1 }), '-1 foto na fila');
assert.strictEqual(textoDaVoz('T-03', { n: 0 }), '0 fotos na fila');
assert.strictEqual(textoDaVoz('T-03', { n: 2 }), '2 fotos na fila');
assert.strictEqual(textoDaVoz('T-03', { n: 1500 }), '1.500 fotos na fila');
assert.strictEqual(textoDaVoz('T-04.sem.fundo', { n: 1 }), 'Fundo um');

assert.strictEqual(erroDe('T-02', {}), 'Falta o valor "nome" para o texto T-02');
assert.strictEqual(erroDe('T-02', { nome: undefined }), 'Falta o valor "nome" para o texto T-02');
assert.strictEqual(erroDe('T-02', { nome: null }), 'Falta o valor "nome" para o texto T-02');
assert.strictEqual(erroDe('T-03', { n: '2' }), 'O valor "n" do texto T-03 escolhe o plural, então precisa ser número');
assert.strictEqual(erroDe('T-03', {}), 'Falta o valor "n" para o texto T-03');
assert.strictEqual(erroDe('T-99'), 'Texto fora do catálogo da Voz: T-99');
assert.strictEqual(erroDe('T-04'), 'O estado T-04 é dividido em partes: titulo, sem');
assert.strictEqual(erroDe('T-04.nada'), 'O estado T-04 não tem a parte "nada": titulo, sem');
assert.strictEqual(erroDe('T-01.nada'), 'O estado T-01 não tem a parte "nada": (nenhuma)');

const emIngles = vm.createContext({ Intl });
emIngles.globalThis = emIngles;
let lingua = 'en';
emIngles.PerpetualMiner = {
  LinguaDaInterface: { atual: () => lingua },
  CATALOGO_DA_VOZ: { 'T-03': '{n} {n|foto|fotos} na fila', 'T-05': 'Só em português' },
  CATALOGO_DA_VOZ_EM_INGLES: { 'T-03': '{n} {n|photo|photos} in the queue' },
};
vm.runInContext(fs.readFileSync('lib/voz/texto.js', 'utf8'), emIngles);
const daVoz = emIngles.PerpetualMiner;
assert.strictEqual(daVoz.textoDaVoz('T-03', { n: 1500 }), '1,500 photos in the queue');
assert.strictEqual(daVoz.textoDaVoz('T-03', { n: 1 }), '1 photo in the queue');
assert.throws(() => daVoz.textoDaVoz('T-05'), /Texto sem inglês no catálogo da Voz: T-05/, 'o que falta em inglês não cai calado no português');

const { Formato } = daVoz;
const semEspacoEstreito = texto => texto.replace(/\u202f/g, ' ');
const CINCO_DE_DEZEMBRO = new Date(2026, 11, 5, 15, 7);
const MOSTRADO = {
  en: { numero: '1,234.5', casas: '2.00', data: 'December 5', hora: '15:07', lista: 'A, B, and C', guardada: 'Dec 5, 2026' },
  pt: { numero: '1.234,5', casas: '2,00', data: '5 de dezembro', hora: '15:07', lista: 'A, B e C', guardada: '05/12/2026' },
};
for (const [qual, esperado] of Object.entries(MOSTRADO)) {
  lingua = qual;
  assert.deepStrictEqual({
    numero: Formato.numero(1234.5),
    casas: Formato.numero(2, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    data: Formato.data(CINCO_DE_DEZEMBRO, { day: 'numeric', month: 'long' }),
    hora: semEspacoEstreito(Formato.hora(CINCO_DE_DEZEMBRO)),
    lista: Formato.lista(['A', 'B', 'C']),
    guardada: Formato.dataGuardada('05/12/2026'),
  }, esperado, `os formatos em ${qual}`);
  assert.strictEqual(Formato.dataGuardada('sem data'), 'sem data');
  assert.strictEqual(Formato.dataGuardada('a/b/c'), 'a/b/c');
}
assert.strictEqual(daVoz.textoDaVoz('T-03', { n: 1500 }), '1.500 fotos na fila', 'a língua vale na hora de escrever');

console.log('ok');
