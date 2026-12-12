'use strict';

const { pararORelogioDoServiceWorker, AGORA_DOS_TESTES } = require('./relogio-parado');

const MEIA_NOITE_MENOS_MEIA_HORA = new Date('2026-09-18T23:30:00');

async function pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao }, em = AGORA_DOS_TESTES) {
  const relogio = await relogioParado({ em });
  await pararORelogioDoServiceWorker(extensao.serviceWorker, em);
  return relogio;
}

const AVISO_DO_LIMITE = Object.freeze({
  hoje: /Limite de relatos atingido\. Este sai sozinho a partir das 13:00\./,
  amanha: /Limite de relatos atingido\. Este sai sozinho amanhã a partir das 00:30\./,
});

module.exports = { pararOsRelogiosDaTelaEDoServiceWorker, AVISO_DO_LIMITE, MEIA_NOITE_MENOS_MEIA_HORA };
