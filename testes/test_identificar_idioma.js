'use strict';

const assert = require('assert');

require('../lib/idioma.js');
require('../lib/trigramas-dos-idiomas.js');
const { identificarIdioma, acompanharIdiomaDoVideo, idiomaDaCaptura, idiomaAposEditar } = globalThis.PerpetualMiner;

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

const NO_LIMITE = [
  'Internacional, nacional, regional, municipal, federal.',
  'Me too.',
  'Die hard.',
  'Мы співаємо пісні щовечора.',
];
for (const texto of NO_LIMITE) assert.strictEqual(identificarIdioma(texto), null, texto);
assert.strictEqual(identificarIdioma('Він сказав «мы» і пішов додому.'), 'uk', 'com letras das duas, os trigramas decidem');

for (const [codigo, texto] of [['de', 'Für über Müller.'], ['pt', 'Não, não são não.']]) {
  assert.strictEqual(identificarIdioma(texto.normalize('NFD')), codigo, 'acento decomposto');
}

const INGLESA = 'Where are you going?';
const depoisDe = (antes, texto, declarado) => {
  const idiomaDaFala = acompanharIdiomaDoVideo();
  antes.forEach(fala => idiomaDaFala(fala));
  return idiomaDaFala(texto, declarado);
};

const SEGUEM_O_VIDEO = [
  'Okay.', 'Come on, man.', 'Me too, me too, me too, me.', 'INTERNATIONAL SPACE STATION', 'DEPARTMENT.',
  "It's open enrollment season.", 'to help protect our astronauts for future exploration missions.',
];
for (const texto of SEGUEM_O_VIDEO) assert.strictEqual(depoisDe([INGLESA], texto), 'en', texto);

const FICAM_DE_FORA = ['Je ne sais pas ce que tu veux.', 'Televisio on auki tänään.', 'Děkuji.', 'Δεν ξέρω', 'Ναι', '2024!'];
for (const texto of FICAM_DE_FORA) assert.notStrictEqual(depoisDe([INGLESA], texto), 'en', texto);
assert.strictEqual(depoisDe([], 'Okay.'), null, 'sem fala certa nem declarado não há Idioma do vídeo');
assert.strictEqual(depoisDe(['Я не знаю, что делать.'], 'Ага.'), 'ru');
assert.notStrictEqual(depoisDe(['Я не знаю, что делать.'], 'Він прийшов.'), 'ru', 'letra que o russo não tem');
assert.strictEqual(depoisDe([INGLESA], 'Okay.', 'da'), null, 'a faixa que declara outro Idioma vale mais que o vídeo');

const FRANCESA = 'Je ne sais pas ce que tu veux.';
assert.strictEqual(depoisDe([INGLESA, FRANCESA, FRANCESA], 'Okay.'), null, 'o Francês passou a ser o Idioma do vídeo');
assert.strictEqual(depoisDe([INGLESA, INGLESA, FRANCESA], 'Lo siento.'), 'en', 'uma fala de fora não muda o Idioma do vídeo');
assert.strictEqual(depoisDe([INGLESA, INGLESA, FRANCESA], 'Okay.'), null, 'a incerta logo depois de uma de fora fica de fora');
assert.strictEqual(depoisDe([INGLESA, FRANCESA, INGLESA], 'Okay.'), 'en');
assert.strictEqual(depoisDe([FRANCESA, INGLESA], 'Okay.'), 'en', 'metade das falas certas basta');
assert.strictEqual(depoisDe([INGLESA], 'Ja, genau so.'), 'en', 'pouca evidência não contraria o vídeo');
const SETE_FRANCESAS = Array(7).fill(FRANCESA);
assert.strictEqual(depoisDe([...Array(8).fill(INGLESA), ...SETE_FRANCESAS.slice(0, 4)], 'Lo siento.'), 'es', 'só as últimas falas decidem');

assert.strictEqual(depoisDe([], 'Okay.', 'en-GB'), 'en', 'o declarado vale enquanto não há fala certa');
assert.strictEqual(depoisDe([], 'DEPARTMENT.', 'en'), 'en', 'o declarado decide a dúvida');
assert.strictEqual(depoisDe([], FRANCESA, 'en'), 'fr');
assert.strictEqual(depoisDe([], 'Okay.', 'fr'), 'fr');
assert.strictEqual(depoisDe([], 'Okay.', 'da'), null);

const COM_TRECHO_ASIATICO = [
  ['en', 'Kawaii (かわいい) is the culture of cuteness in Japan.'],
  ['en', 'BTS (방탄소년단) is a South Korean boy band formed in 2010.'],
  ['en', "China, officially the People's Republic of China (中华人民共和国), is a country in East Asia."],
  ['en', 'He said ありがとう to me yesterday.'],
  ['en', 'The word コーヒー means that you want a cup of coffee.'],
  ['ru', 'Караоке (カラオケ) — вид развлечения.'],
  ['ja', 'YouTubeで見た'],
  ['ja', 'iPhoneを買いました'],
  ['ko', 'Samsung (삼성)'],
];
assert.deepStrictEqual(COM_TRECHO_ASIATICO.map(([, texto]) => [identificarIdioma(texto), texto]), COM_TRECHO_ASIATICO);
assert.notStrictEqual(identificarIdioma('Hello ツ'), 'ja', 'um só sinal não decide a linha');
assert.strictEqual(depoisDe([INGLESA], 'Say ありがとう, okay?'), 'en', 'a citação não tira a linha do vídeo');

const INGLESAS_PARECIDAS_COM_OUTRO = [
  'Our politicians are criminals.',
  'Cookies are delicious.',
  'He has no moral values.',
  'Salt dissolves in water.',
];
assert.deepStrictEqual(INGLESAS_PARECIDAS_COM_OUTRO.filter(texto => idiomaDaCaptura(texto).idioma !== 'Inglês'), []);
assert.strictEqual(idiomaAposEditar({ idioma: 'Francês' }, 'I think the cookies are delicious today.'), 'Inglês', 'o texto claro em inglês corrige o Idioma errado');

assert.strictEqual(identificarIdioma('Salt dissolves in water.', 'en'), 'en', 'o declarado decide abaixo da margem larga');
assert.strictEqual(identificarIdioma('Das klingt sehr interessant.', 'de'), 'de');

assert.deepStrictEqual(['eng', 'English', 'und'].map(declarado => depoisDe([INGLESA], 'Okay.', declarado)), ['en', 'en', 'en']);

console.log('identificar o idioma: tudo certo');
