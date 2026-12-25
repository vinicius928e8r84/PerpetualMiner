'use strict';

const assert = require('assert');

require('../lib/palavras-da-frase.js');
const { PalavrasDaFrase } = globalThis.PerpetualMiner;

const FRASES = [
  ['ja', '昨日、東京でiPhone 15を3.5万円で買いました！'],
  ['ja', '「猫が好きです。」\n𠮷野家で👨‍👩‍👧と食べた…'],
  ['ja', 'ｉＰｈｏｎｅで１２３　コーヒー・ショップ'],
  ['zh', '我昨天在北京买了一台iPhone 15，花了3,500元！'],
  ['zh', '他說don’t worry，state-of-the-art沒問題。'],
  ['ko', '어제 서울에서 iPhone를 샀어요!'],
  ['ko', '값은  3,500원이에요. 정말?'],
  ['ja', 'OK, let\'s go.'],
  ['zh', ' \n '],
  ['ja', '…！？'],
];

const palavras = (texto, idioma) => PalavrasDaFrase.separar(texto, idioma).filter(p => p.isWord).map(p => p.text);
const contem = (texto, idioma, esperadas) => {
  const achadas = palavras(texto, idioma);
  for (const palavra of esperadas) assert.ok(achadas.includes(palavra), `${palavra} em ${achadas.join('|')}`);
};

function juntarAsPartesDevolveAFraseOriginal() {
  for (const [idioma, texto] of FRASES) {
    assert.strictEqual(PalavrasDaFrase.separar(texto, idioma).map(p => p.text).join(''), texto);
  }
}

function cadaParteDizOndeComecaNaFraseOriginal() {
  for (const [idioma, texto] of FRASES) {
    for (const { text, inicio } of PalavrasDaFrase.separar(texto, idioma)) {
      assert.ok(text.length > 0, 'nenhuma parte vazia');
      assert.strictEqual(texto.slice(inicio, inicio + text.length), text);
    }
  }
  const repetida = PalavrasDaFrase.separar('猫と猫', 'ja').filter(p => p.text === '猫');
  assert.deepStrictEqual(repetida.map(p => p.inicio), [0, 2], 'a mesma Palavra duas vezes tem duas posições');
}

function aFraseSemEspacosSaiEmPalavras() {
  contem('昨日、東京で猫を見た。', 'ja', ['昨日', '東京', '猫']);
  contem('我昨天在北京喝咖啡。', 'zh', ['我', '昨天', '北京', '咖啡']);
  assert.deepStrictEqual(palavras('어제 서울에서 친구를 만났어요.', 'ko'), ['어제', '서울에서', '친구를', '만났어요']);
}

function aPontuacaoEOEspacoFicamForaDasPalavras() {
  for (const [idioma, texto] of FRASES) {
    for (const { text, isWord } of PalavrasDaFrase.separar(texto, idioma)) {
      assert.strictEqual(isWord, /[\p{L}\p{N}]/u.test(text), text);
      if (isWord) assert.ok(!/[\s、。，！？「」…・]/u.test(text), text);
    }
  }
  assert.deepStrictEqual(palavras('…！？', 'ja'), []);
}

function oTrechoEmLetrasLatinasOuNumerosFicaInteiro() {
  contem(FRASES[0][1], 'ja', ['iPhone', '15', '3.5']);
  contem(FRASES[2][1], 'ja', ['ｉＰｈｏｎｅ', '１２３']);
  contem(FRASES[3][1], 'zh', ['iPhone', '15', '3,500']);
  contem(FRASES[4][1], 'zh', ['don’t', 'worry', 'state-of-the-art']);
  contem(FRASES[5][1], 'ko', ['iPhone', '를']);
  contem('朝にcaféで', 'ja', ['café']);
  assert.deepStrictEqual(palavras('OK, let\'s go.', 'ja'), ['OK', 'let\'s', 'go'], 'a vírgula e o ponto do fim ficam fora');
}

function aParteTemOsMesmosCamposDoTokenizar() {
  assert.deepStrictEqual(PalavrasDaFrase.separar('OK。', 'ja'), [
    { text: 'OK', isWord: true, clean: 'ok', inicio: 0 },
    { text: '。', isWord: false, clean: null, inicio: 2 },
  ]);
}

function oVazioNaoTemPartes() {
  for (const vazio of ['', null, undefined]) assert.deepStrictEqual(PalavrasDaFrase.separar(vazio, 'ja'), []);
}

function semOSegmentadorARespostaENuloENaoUmaPalavraInventada() {
  const Segmenter = Intl.Segmenter;
  Intl.Segmenter = undefined;
  try {
    assert.strictEqual(PalavrasDaFrase.separar('猫が好きです。', 'ja'), null);
    assert.strictEqual(PalavrasDaFrase.separar('', 'ja'), null);
  } finally {
    Intl.Segmenter = Segmenter;
  }
  assert.ok(palavras('猫が好きです。', 'ja').includes('猫'));
}

juntarAsPartesDevolveAFraseOriginal();
cadaParteDizOndeComecaNaFraseOriginal();
aFraseSemEspacosSaiEmPalavras();
aPontuacaoEOEspacoFicamForaDasPalavras();
oTrechoEmLetrasLatinasOuNumerosFicaInteiro();
aParteTemOsMesmosCamposDoTokenizar();
oVazioNaoTemPartes();
semOSegmentadorARespostaENuloENaoUmaPalavraInventada();

console.log('as Palavras da Frase: tudo certo');
