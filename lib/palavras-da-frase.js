'use strict';

(function (raiz) {
  const TEM_LETRA_OU_NUMERO = /[\p{L}\p{N}]/u;
  const LATINO = '[\\p{Script=Latin}\\p{Nd}]\\p{M}*';
  const LIGACAO = '[-\'’.．]|(?<=\\p{Nd}),(?=\\p{Nd})';
  const TRECHO_LATINO = new RegExp(`((?:${LATINO})+(?:(?:${LIGACAO})(?:${LATINO})+)*)`, 'u');

  const segmentadores = new Map();

  function segmentadorDo(idioma) {
    if (!segmentadores.has(idioma)) segmentadores.set(idioma, new Intl.Segmenter(idioma, { granularity: 'word' }));
    return segmentadores.get(idioma);
  }

  function textosDasPartes(frase, idioma) {
    return frase.split(TRECHO_LATINO).flatMap((trecho, i) => {
      const latino = i % 2 === 1;
      return latino ? [trecho] : Array.from(segmentadorDo(idioma).segment(trecho), parte => parte.segment);
    });
  }

  function separar(texto, idioma) {
    if (typeof Intl.Segmenter !== 'function') return null;
    let proximo = 0;
    return textosDasPartes(String(texto ?? ''), idioma).map(text => {
      const inicio = proximo;
      proximo += text.length;
      const isWord = TEM_LETRA_OU_NUMERO.test(text);
      return { text, isWord, clean: isWord ? text.toLowerCase() : null, inicio };
    });
  }

  raiz.PalavrasDaFrase = Object.freeze({ separar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
