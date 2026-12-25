'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const ARQUIVOS = [
  'catalogo.js', 'catalogo-configuracoes.js', 'catalogo-configuracoes.en.js', 'catalogo-anki.js', 'catalogo-boas-vindas.js', 'catalogo-boas-vindas.en.js',
  'catalogo-envio.js', 'catalogo-nivel.js', 'catalogo-nivel.en.js', 'catalogo-relato.js', 'catalogo-relato.en.js', 'texto.js',
];
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

function vozEm(lingua) {
  const contexto = vm.createContext({ PerpetualMiner: { LinguaDaInterface: { atual: () => lingua } } });
  ARQUIVOS.forEach(arquivo => vm.runInContext(ler(`lib/voz/${arquivo}`), contexto));
  return contexto.PerpetualMiner.textoDaVoz;
}

const emPortugues = vozEm('pt');
const emIngles = vozEm('en');

test('o ranking compara com quem está no ranking, não com todo mundo que fez o quiz', () => {
  assert.strictEqual(emPortugues('ONB-24.melhorQue', { x: 67 }), 'Você foi melhor que 67% das pessoas do ranking');
  assert.strictEqual(emPortugues('ONB-24.primeira'), 'Ainda não há mais ninguém no ranking. Ele começa quando mais gente topar aparecer.');
  assert.strictEqual(emIngles('ONB-24.melhorQue', { x: 67 }), 'You did better than 67% of the people in the ranking');
  assert.strictEqual(emIngles('ONB-24.primeira'), 'No one else is in the ranking yet. It starts when more people choose to appear in it.');
});
