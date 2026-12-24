'use strict';

const assert = require('assert');

require('../lib/idioma.js');
require('../lib/trigramas-dos-idiomas.js');
const { identificarIdioma } = globalThis.PerpetualMiner;

const PELO_TEXTO = [
  ['en', 'She went to the other side.'],
  ['fr', 'Je ne sais pas ce que tu veux.'],
  ['es', 'No sé lo que quieres hacer.'],
  ['it', 'Non so che cosa vuoi fare.'],
  ['pt', 'Eu não sei o que você quer fazer.'],
  ['de', 'Ich weiß nicht, was du willst.'],
  ['ru', 'Я не знаю, что делать.'],
  ['uk', 'Я не знаю, що робити.'],
  ['ru', 'Я улыбаюсь'],
  ['uk', 'Дякую тобі'],
  ['ja', '何をしたいのか分からない。'],
  ['zh', '我不知道你想做什么。'],
  ['ko', '네가 뭘 원하는지 모르겠어.'],
];

const INCERTAS = ['', '2024!', 'Okay.', 'Run!', '大丈夫', 'مرحبا بكم', 'Tôi không biết bạn muốn gì.'];

for (const [codigo, texto] of PELO_TEXTO) assert.strictEqual(identificarIdioma(texto), codigo, texto);
for (const texto of INCERTAS) assert.strictEqual(identificarIdioma(texto), null, texto);

assert.strictEqual(identificarIdioma('Okay.', 'en-US'), 'en', 'o declarado decide o que o texto não decide');
assert.strictEqual(identificarIdioma('大丈夫', 'ja'), 'ja');
assert.strictEqual(identificarIdioma('Je ne sais pas ce que tu veux.', 'en'), 'fr', 'o texto claro vence o declarado errado');
assert.strictEqual(identificarIdioma('Я не знаю, что делать.', 'en'), 'ru', 'o declarado de outra escrita não vale');

console.log('identificar o idioma: tudo certo');
