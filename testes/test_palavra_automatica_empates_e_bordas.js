'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..');
const contexto = { console };
contexto.globalThis = contexto;
vm.createContext(contexto);
for (const arquivo of ['lib/voz/catalogo.js', 'lib/voz/catalogo-configuracoes.js', 'lib/voz/catalogo-anki.js', 'lib/voz/catalogo-boas-vindas.js', 'lib/voz/catalogo-envio.js', 'lib/voz/texto.js', 'lib/idioma.js', 'lib/mineracao.js', 'lib/palavras-frequentes-en.js', 'lib/palavras-frequentes-ru.js', 'lib/palavras-frequentes.js', 'lib/palavras-gramaticais.js', 'lib/palavra-em-duvida.js', 'lib/palavra-automatica.js']) {
  vm.runInContext(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), contexto, { filename: arquivo });
}
const { PalavraAutomatica } = contexto.PerpetualMiner;
const plano = valor => JSON.parse(JSON.stringify(valor));

function vocabulario({ words = [], termInfo = {}, wordInfo = {} } = {}) {
  return {
    available: true,
    words: new Set(words),
    terms: new Set(),
    wordInfo: new Map(Object.entries(wordInfo)),
    termInfo: new Map(Object.entries(termInfo).map(([termo, status]) => [termo, { status }])),
  };
}

const comTermos = ({ words = [], terms = {}, wordInfo = {} }) => ({
  ...vocabulario({ words, wordInfo, termInfo: terms }),
  terms: new Set(Object.keys(terms)),
});

const escolher = (texto, vocab = vocabulario(), lang = 'en', options = {}) => plano(PalavraAutomatica.escolher(texto, lang, vocab, options));

// Quem vence quando duas coisas disputam a vaga: [frase, conhecidas, estados, escolhida]
const DISPUTAS = [
  ['cup of tea, gruel', [], {}, ['cup@0', 'of@2', 'tea@4']],
  ['gruel, cup of tea', [], {}, ['gruel@0']],
  ['walrus, sowing wheat', ['wheat'], { 'sowing wheat': 'mixed' }, ['walrus@0']],
  ['sow oat, around the clock', ['sow'], {}, ['around@5', 'the@7', 'clock@9']],
  ['sow oats, around the clock', ['sow'], {}, ['sow@0', 'oats@2']],
  ['around the clock, sow oat', ['sow'], { 'around the clock': 'new', 'sow oat': 'new' }, ['sow@7', 'oat@9']],
  ['around the clock, sow oat', ['sow'], { 'around the clock': 'recent', 'sow oat': 'recent' }, ['sow@7', 'oat@9']],
  ['lynx, sow oat', ['sow'], { 'sow oat': 'mixed' }, ['lynx@0']],
  ['fritter away, sow oat', ['sow'], { 'fritter away': 'seen', 'sow oat': 'recent' }, ['fritter@0', 'away@2']],
  ['sow oat, fritter away', ['sow'], { 'sow oat': 'recent', 'fritter away': 'seen' }, ['sow@0', 'oat@2']],
  ['fritter away, cup of tea', [], { 'fritter away': 'recent', 'cup of tea': 'new' }, ['fritter@0', 'away@2']],
  ['cup of tea, fritter away', [], { 'cup of tea': 'new', 'fritter away': 'recent' }, ['cup@0', 'of@2', 'tea@4']],
  ['cups of tea, fritter away', [], { 'cups of tea': 'recent', 'fritter away': 'mixed' }, ['fritter@7', 'away@9']],
  ['house of cards, fritter away', [], { 'house of cards': 'recent', 'fritter away': 'mixed' }, ['house@0', 'of@2', 'cards@4']],
  ['around the clock, fritter away', ['clock'], { 'around the clock': 'recent', 'fritter away': 'seen' }, ['fritter@7', 'away@9']],
];
for (const [frase, conhecidas, estados, escolhida] of DISPUTAS) {
  assert.deepStrictEqual(
    escolher(frase, vocabulario({ words: conhecidas, termInfo: estados }), 'en', { limit: 1 }),
    escolhida,
    `${frase} ${JSON.stringify(estados)}`,
  );
}

assert.strictEqual(PalavraAutomatica.chaveDoTermo("Well-Known Rock'n'Roll!"), "well-known rock'n'roll", 'o hífen e o apóstrofo de dentro da palavra ficam na chave');

assert.deepStrictEqual(escolher('fritter away', vocabulario({ words: ['fritter'] }), 'en', { limit: 1 }), ['fritter@0', 'away@2'], 'o verbo forte vale mesmo já conhecido sozinho');

assert.deepStrictEqual(escolher('bring water'), ['bring@0', '|', 'water@2'], 'palavra de cinco letras em -ing não puxa a seguinte como objeto');

const RUSSA_DE_25 = 'превысокомногорассмотрите';
const RUSSA_DE_26 = `${RUSSA_DE_25}л`;
assert.deepStrictEqual(
  escolher(`${RUSSA_DE_25} ${RUSSA_DE_26}`, vocabulario(), 'ru'),
  [`${RUSSA_DE_25}@0`],
  'em russo o tamanho só conta até 25 letras; no empate vence a primeira',
);

async function vocabularioSoQuandoHaPalavras() {
  let leituras = 0;
  const ler = async () => { leituras++; return vocabulario(); };
  for (const semPalavras of ['', undefined, '?! ...']) {
    assert.deepStrictEqual(plano(await PalavraAutomatica.escolherCom(semPalavras, 'en', ler)), []);
  }
  assert.strictEqual(leituras, 0, 'sem palavras o vocabulário nem é lido');
  assert.deepStrictEqual(plano(await PalavraAutomatica.escolherCom('gruel', 'en', vocabulario())), ['gruel@0'], 'aceita o vocabulário já lido');
}

const avaliar = async (texto, vocab, nivel = 'avancado') => plano(await PalavraAutomatica.avaliar(texto, 'en', { vocabulario: vocab, nivel }));
const aceita = (...keywords) => ({ accept: true, reason: 'en_new_item', keywords });
const NADA_NOVO = { accept: false, reason: 'nada_novo' };
const NAO_E_I_MAIS_1 = { accept: false, reason: 'nao_e_i_mais_1' };

async function termosConhecidosDoBaralho() {
  const cincoPalavras = 'look forward to seeing you';
  const conhece = (...termos) => comTermos({ terms: Object.fromEntries(termos.map(termo => [termo, 'mature'])) });

  assert.deepStrictEqual(await avaliar('gave up', conhece('gave up')), NADA_NOVO, 'o termo cobre a linha inteira, do começo ao fim');
  assert.deepStrictEqual(await avaliar(cincoPalavras, conhece(cincoPalavras)), NADA_NOVO, 'um termo de cinco palavras cobre');
  assert.deepStrictEqual(await avaliar(`${cincoPalavras} zebra`, conhece(cincoPalavras)), aceita('zebra@10'), 'a palavra logo depois do termo continua nova');
  assert.deepStrictEqual(
    await avaliar(`${cincoPalavras} soon zebra`, conhece(`${cincoPalavras} soon`)),
    NAO_E_I_MAIS_1,
    'o baralho não é consultado por termos de mais de cinco palavras',
  );
}

async function nomesPropriosNoMeioDaFrase() {
  const vocab = vocabulario({ words: ['then', 'saw', 'wait'] });
  assert.deepStrictEqual(await avaliar('Then saw eBay', vocab), aceita('ebay@4'), 'maiúscula só no meio da palavra não é nome próprio');
  assert.deepStrictEqual(await avaliar('Then Harry saw zebra.', vocab), aceita('zebra@6'), 'o ponto no fim da linha não faz o nome abrir frase');
  assert.deepStrictEqual(await avaliar('Wait...Then Harry saw zebra', vocab), aceita('zebra@10'), 'reticências antes da palavra anterior não contam para o nome');
}

async function verboFortePartido() {
  const vocab = vocabulario({ words: ['money', 'slowly', 'away'] });
  const casos = [
    ['fritter', ['fritter@0']],
    ['fritter it', ['fritter@0']],
    ['fritter it slowly', ['fritter@0']],
    ['fritter money away', ['fritter@0']],
    ['fritter away', ['fritter@0', 'away@2']],
    ['fritter it away', ['fritter@0', 'away@4']],
  ];
  for (const [texto, keywords] of casos) {
    assert.deepStrictEqual(await avaliar(texto, vocab), aceita(...keywords), texto);
  }
}

(async () => {
  await vocabularioSoQuandoHaPalavras();
  await termosConhecidosDoBaralho();
  await nomesPropriosNoMeioDaFrase();
  await verboFortePartido();
  console.log('test_palavra_automatica_empates_e_bordas: ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
