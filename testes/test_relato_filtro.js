'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/relato-filtro.js');
const { filtrar, LIMITE_DA_DESCRICAO, LIMITE_DE_UMA_PALAVRA } = globalThis.PerpetualMiner.FiltroDoRelato;

const dito = (entrada, esperado, tirou) => {
  const saida = filtrar(entrada);
  assert.strictEqual(saida.texto, esperado, JSON.stringify(entrada));
  assert.strictEqual(saida.tirouAlgo, tirou, `tirouAlgo de ${JSON.stringify(entrada)}`);
};

dito('', '', false);
dito('   ', '', false);
dito(undefined, '', false);
dito('A legenda sumiu depois do anúncio.', 'A legenda sumiu depois do anúncio.', false);
dito('Pode ser e/ou ele/ela, 50% das vezes.', 'Pode ser e/ou ele/ela, 50% das vezes.', false);
dito('Abri https://exemplo.com/video?v=1 e travou', 'Abri e travou', true);
dito('Veja (www.exemplo.com) agora', 'Veja agora', true);
dito('exemplo.com/caminho some', 'some', true);
dito('Escrevi para ana@exemplo.com e para @dono', 'Escrevi para e para', true);
dito('Erro em chrome-extension://abcdefghijklmnop/lib/x.js:10', 'Erro em', true);
dito('Está em C:\\pasta\\x.txt e em /srv/dados/x.txt e em ~/x', 'Está em e em e em', true);
dito('Minha chave é sk-abcdefgh12345678 e AIzaSyABCDEFGHIJ', 'Minha chave é e', true);
dito('linha 1\n\n\n\nlinha 2', 'linha 1\n\nlinha 2', false);
dito('ＡＢＣ＠ｅｘ.com ficou', 'ficou', true);
dito('a\u200B@\u200Bb ficou', 'ficou', true);
dito('x'.repeat(LIMITE_DE_UMA_PALAVRA + 1), '', true);
dito('x'.repeat(LIMITE_DE_UMA_PALAVRA), 'x'.repeat(LIMITE_DE_UMA_PALAVRA), false);

const comTudo = filtrar(`${'palavra '.repeat(400)}`);
assert.strictEqual([...comTudo.texto].length <= LIMITE_DA_DESCRICAO, true, 'a descrição é cortada em 2.000 caracteres');
assert.strictEqual(comTudo.cortou, true);
assert.strictEqual(comTudo.tirouAlgo, false, 'cortar não é tirar');
assert.strictEqual(filtrar('palavra '.repeat(10)).cortou, false);

const SUJEIRA = ['http://a.b/c', 'https://x', 'ftp://s', 'www.a.com', 'a@b.c', '@fulano', 'chrome-extension://id/x.js', '/etc/passwd', 'C:\\x\\y', '~/z', './w', '../v',
  'sk-ZZZZZZZZZZZZ', 'AIzaZZZZZZZZZZZZ', 'a/b/c', 'u\\v', 'x'.repeat(80), 'ok', 'ação', 'e/ou', '😀', '＠', '://'];
const PEDACOS = ['', ' ', '\n', '\t', '\u00a0', 'texto', 'Olá', '1234', '.', ',', '(', ')'];

function sorteio(semente) {
  let s = semente;
  return n => { s = (s * 1664525 + 1013904223) % 4294967296; return s % n; };
}

for (let rodada = 0; rodada < 400; rodada += 1) {
  const sorte = sorteio(rodada + 1);
  const entrada = Array.from({ length: 1 + sorte(30) }, () => (sorte(2) ? SUJEIRA[sorte(SUJEIRA.length)] : PEDACOS[sorte(PEDACOS.length)])).join(sorte(2) ? ' ' : '');
  const { texto } = filtrar(entrada);
  assert(!texto.includes('://'), `:// em ${JSON.stringify(texto)}`);
  assert(!/[@＠]/.test(texto), `@ em ${JSON.stringify(texto)}`);
  assert(!/chrome-extension/i.test(texto), `chrome-extension em ${JSON.stringify(texto)}`);
  assert(!/(^|[\s("'])(?:[/~]|\.{1,2}[/\\]|[A-Za-z]:[/\\])/.test(texto) && !texto.includes('\\'), `caminho em ${JSON.stringify(texto)}`);
  assert(!/\S{33,}/u.test(texto), `sequência longa em ${JSON.stringify(texto)}`);
  assert(!/(?:sk-|AIza)\w{8,}/.test(texto), `chave em ${JSON.stringify(texto)}`);
  assert([...texto].length <= LIMITE_DA_DESCRICAO);
  assert.deepStrictEqual(filtrar(texto).texto, texto, 'filtrar de novo não muda nada');
}

console.log('ok: o filtro do texto livre tira o que identifica e corta em 2.000 caracteres');
