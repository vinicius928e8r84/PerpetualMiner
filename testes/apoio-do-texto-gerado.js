'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RAIZ = path.resolve(__dirname, '..');
const SEMENTE = Number(process.env.PM_SEMENTE || 1);
const MULTIPLICADOR = Number(process.env.PM_CASOS || 1);

function carregar(arquivos) {
  const contexto = { console, AbortSignal };
  contexto.globalThis = contexto;
  vm.createContext(contexto);
  for (const arquivo of arquivos) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), contexto, { filename: arquivo });
  }
  return contexto.PerpetualMiner;
}

const PEDACOS = Object.freeze([
  'the', 'put', 'up', 'with', 'it', 'frittered', 'sow', 'seed', 'around', 'clock', 'out', 'of', 'Anna', 'NASA', "can't", 'mother-in-law', 'x', 'a',
  'я', 'не', 'мальчик', 'ещё', 'Москва', 'из-за',
  'café', 'café', 'naïve', 'мой', '\u0301', '\u0308', '\u0306', 'İ', 'ß', 'ﬁ', 'ǅ', 'Σ',
  '😀', '👨‍👩‍👧', '🇧🇷', '👍🏽', '\ufe0f', '\u200d', '\ud800', '\udc00', '𝔘',
  'שלום', 'مرحبا', 'اَلْعَرَبِيَّةُ', '\u200f', '\u200e', '\u202e', '\u202c',
  '中文', 'ไทย', '한글', '３', '①', 'Ⅻ', '½', '2024', '7',
  ' ', ' ', ' ', ' ', ' ', ' ', '  ', '\t', ' ', '\u3000', '\u200b', '\ufeff',
  '\n', '\r\n', ' ', '',
  '.', ',', '!', '?', '…', ':', ';', '-', ' - ', ' : ', ' | ', '|', "'", '’', '"', '(', ')', '[', ']', '<', '>', '&', '@', '@3', '_', '/', '\\', '$', '*', '+', '{', '}',
  '[Contexto:', '[Context:', 'Desconhecido', 'null', 'undefined', '__proto__', 'constructor',
]);

function sorteio(semente) {
  let a = semente >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gerador(semente) {
  const sortear = sorteio(semente);
  const inteiro = n => Math.floor(sortear() * n);
  const um = lista => lista[inteiro(lista.length)];
  const chance = p => sortear() < p;
  const vezes = (maximo, fazer) => Array.from({ length: inteiro(maximo + 1) }, fazer);
  const qualquerLetra = () => String.fromCodePoint(inteiro(chance(0.7) ? 0x3000 : 0x110000));
  const pedaco = () => (chance(0.05) ? qualquerLetra() : um(PEDACOS));
  const texto = (maximo = 30) => vezes(maximo, pedaco).join(chance(0.5) ? ' ' : '');
  return { inteiro, um, chance, vezes, pedaco, texto };
}

function propriedade(nome, casos, fazer) {
  const total = Math.ceil(casos * MULTIPLICADOR);
  for (let caso = 0; caso < total; caso++) {
    const semente = (Math.imul(SEMENTE, 0x9E3779B1) + caso) >>> 0;
    const entradas = [];
    try {
      fazer(gerador(semente), entrada => { entradas.push(entrada); return entrada; });
    } catch (erro) {
      erro.message = `${nome}: caso ${caso} (PM_SEMENTE=${SEMENTE}), entradas ${JSON.stringify(entradas)}\n${erro.message}`;
      throw erro;
    }
  }
  return total;
}

// Sem uma sequência longa de espaços no meio: ler e normalizar_frase_ru são quadráticos nela (defeito conhecido).
const LINHAS_DE_100_MIL_LETRAS = Object.freeze(Object.fromEntries(Object.entries({
  uma_palavra: 'a',
  maiusculas: 'A',
  palavras: 'put it up ',
  russo: 'не мальчик ',
  emoji: '😀',
  familia: '👨‍👩‍👧',
  direita_para_a_esquerda: '\u202eשלום مرحبا ',
  acentos_combinados: 'é̈',
  so_acentos: '\u0301',
  pontuacao: '!?.,-',
  hifens: 'a-',
  barras: 'a | ',
}).map(([nome, pedaco]) => [nome, pedaco.repeat(Math.ceil(100000 / pedaco.length))])));

function semTravar(nome, chamada, prazoMs = 1500) {
  const inicio = performance.now();
  const saida = chamada();
  const levou = performance.now() - inicio;
  if (levou > prazoMs) throw new Error(`${nome} levou ${levou.toFixed(0)} ms (prazo ${prazoMs} ms)`);
  return saida;
}

module.exports = { RAIZ, carregar, gerador, propriedade, semTravar, LINHAS_DE_100_MIL_LETRAS };
