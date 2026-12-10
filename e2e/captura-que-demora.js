'use strict';

async function capturaQueDemora(extensao) {
  await extensao.serviceWorker.evaluate(() => {
    const daTela = chrome.tabs.captureVisibleTab.bind(chrome.tabs);
    globalThis.capturasPedidas = 0;
    chrome.tabs.captureVisibleTab = (...argumentos) => {
      globalThis.capturasPedidas += 1;
      return new Promise(resolve => { setTimeout(resolve, 800); }).then(() => daTela(...argumentos));
    };
  });
  return () => extensao.serviceWorker.evaluate(() => globalThis.capturasPedidas);
}

module.exports = { capturaQueDemora };
