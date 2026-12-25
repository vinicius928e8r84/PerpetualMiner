'use strict';

const LIMITES = Object.freeze({ letrasDoPost: 280, segundosDoShort: 40, segundosDoGancho: 2, bytesDaPagina: 20000 });
const PALAVRAS_POR_SEGUNDO = 2.5;
const LETRAS_DE_UM_LINK_NO_X = 23;
const LINK = /https?:\/\/\S+/g;

const FAIXAS_QUE_CONTAM_UM = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]];
const contaUm = codigo => FAIXAS_QUE_CONTAM_UM.some(([de, ate]) => codigo >= de && codigo <= ate);

function letrasNoX(texto) {
  const links = texto.match(LINK) || [];
  const semLinks = [...texto.normalize('NFC').replace(LINK, '')];
  return semLinks.reduce((soma, letra) => soma + (contaUm(letra.codePointAt(0)) ? 1 : 2), links.length * LETRAS_DE_UM_LINK_NO_X);
}

const contarPalavras = texto => (texto.match(/[\p{L}\p{N}]+/gu) || []).length;

function segundosDeFala(texto) {
  return Math.ceil((contarPalavras(texto) / PALAVRAS_POR_SEGUNDO) * 2) / 2;
}

module.exports = { LIMITES, PALAVRAS_POR_SEGUNDO, letrasNoX, contarPalavras, segundosDeFala };
