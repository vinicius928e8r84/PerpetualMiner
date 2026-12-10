'use strict';

const segurarAsRespostasDeMinerar = extensao => extensao.serviceWorker.evaluate(() => {
  globalThis.__gravarDeVerdade ??= chrome.storage.local.set;
  globalThis.__gravacoesDaFraseSeguradas = [];
  chrome.storage.local.set = (valores, callback) => {
    if (!valores || !('frases' in valores)) return globalThis.__gravarDeVerdade.call(chrome.storage.local, valores, callback);
    return new Promise(resolve => {
      globalThis.__gravacoesDaFraseSeguradas.push(() => globalThis.__gravarDeVerdade.call(chrome.storage.local, valores)
        .then(() => { callback?.(); resolve(); }));
    });
  };
});

const respostasSeguradas = extensao => extensao.serviceWorker.evaluate(() => globalThis.__gravacoesDaFraseSeguradas.length);

const soltarAsRespostasDeMinerar = extensao => extensao.serviceWorker.evaluate(() => {
  chrome.storage.local.set = globalThis.__gravarDeVerdade;
  for (const soltar of globalThis.__gravacoesDaFraseSeguradas.splice(0)) soltar();
});

module.exports = { segurarAsRespostasDeMinerar, respostasSeguradas, soltarAsRespostasDeMinerar };
