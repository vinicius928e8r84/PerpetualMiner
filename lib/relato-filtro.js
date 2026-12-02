'use strict';

(function (raiz) {
  const LIMITE_DA_DESCRICAO = 2000;
  const LIMITE_DE_UMA_PALAVRA = 32;

  const SEM_FORMA = /[\u200B-\u200D\u2060\uFEFF]/g;
  const COMECO_DE_CAMINHO = /^(?:[/~]|\.{1,2}[/\\]|[A-Za-z]:[/\\])/;
  const ENDERECO_SEM_ESQUEMA = /^[\w-]+(?:\.[\w-]+)+\//;
  const CHAVE = /(?:sk-|AIza|ghp_|gho_|xox[a-z]-)[\w-]{8,}/;

  const comprimento = palavra => [...palavra].length;

  const nucleo = palavra => palavra.replace(/^[^\p{L}\p{N}/~.\\]+/u, '');

  const ehEndereco = palavra => palavra.includes('://') || /^www\./i.test(nucleo(palavra)) || ENDERECO_SEM_ESQUEMA.test(nucleo(palavra));
  const ehEmailOuMencao = palavra => palavra.includes('@');
  const ehDaExtensao = palavra => /chrome-extension/i.test(palavra);
  const ehCaminho = palavra => COMECO_DE_CAMINHO.test(nucleo(palavra)) || palavra.includes('\\') || (palavra.match(/\//g) || []).length >= 2;
  const ehChave = palavra => CHAVE.test(palavra);
  const ehLonga = palavra => comprimento(palavra) > LIMITE_DE_UMA_PALAVRA;

  const REGRAS = [ehEndereco, ehEmailOuMencao, ehDaExtensao, ehCaminho, ehChave, ehLonga];
  const deveSair = palavra => REGRAS.some(regra => regra(palavra));

  function arrumarOsEspacos(texto) {
    return texto.replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function cortar(texto, limite) {
    const letras = [...texto];
    return letras.length <= limite ? texto : letras.slice(0, limite).join('').trimEnd();
  }

  function filtrar(entrada, { limite = LIMITE_DA_DESCRICAO } = {}) {
    const original = typeof entrada === 'string' ? entrada : '';
    let tirouAlgo = false;
    const semAsPalavras = original.normalize('NFKC').replace(SEM_FORMA, '').replace(/\S+/g, palavra => {
      if (!deveSair(palavra)) return palavra;
      tirouAlgo = true;
      return '';
    });
    const arrumado = arrumarOsEspacos(semAsPalavras);
    const texto = cortar(arrumado, limite);
    return { texto, tirouAlgo, cortou: texto.length < arrumado.length };
  }

  raiz.FiltroDoRelato = Object.freeze({ LIMITE_DA_DESCRICAO, LIMITE_DE_UMA_PALAVRA, filtrar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
