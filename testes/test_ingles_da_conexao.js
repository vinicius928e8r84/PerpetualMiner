'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

const contexto = vm.createContext({ PerpetualMiner: {} });
for (const nome of ['catalogo-anki', 'catalogo-envio']) vm.runInContext(ler(`lib/voz/${nome}.en.js`), contexto);
const INGLES = contexto.PerpetualMiner.CATALOGO_DA_VOZ_EM_INGLES;

test('os três pontos do cartão têm em inglês os nomes que o Anki usa', () => {
  const { 'BRG-34': baralhos, 'BRG-35': vocabulario } = INGLES;
  assert.deepStrictEqual([baralhos.novos, baralhos.recentes, baralhos.maduros], ['New', 'Young', 'Mature']);
  assert.deepStrictEqual([vocabulario.novas, vocabulario.recentes, vocabulario.maduros], ['New', 'Young', 'Mature']);
  assert.deepStrictEqual([vocabulario.novo, vocabulario.recente, vocabulario.maduro], ['New', 'Young', 'Mature']);
});
