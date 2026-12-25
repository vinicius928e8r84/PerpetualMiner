'use strict';

(function (raiz) {
  const PRAZO_DA_RESPOSTA_MS = 3000;

  function noPrazo(pergunta) {
    let prazo = null;
    const venceu = new Promise((_, reject) => {
      prazo = setTimeout(() => reject(new Error('a Nuvem não respondeu a tempo')), PRAZO_DA_RESPOSTA_MS);
    });
    return Promise.race([pergunta, venceu]).finally(() => clearTimeout(prazo));
  }

  function criar({ nuvemDaConta }) {
    async function perguntar(texto) {
      const nuvem = await nuvemDaConta();
      return Boolean(nuvem) && nuvem.temFraseComOTexto(texto);
    }

    return async function jaNaNuvem(texto) {
      try {
        return await noPrazo(perguntar(texto));
      } catch (erro) {
        console.warn('[Mineração automática] procurar a fala na Nuvem falhou:', erro?.message);
        return false;
      }
    };
  }

  raiz.FalaNaNuvem = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
