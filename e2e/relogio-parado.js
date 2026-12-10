'use strict';

const MARGEM_MINIMA_MS = 5 * 60_000;
const AGORA_DOS_TESTES = new Date('2026-09-18T12:00:00');

function margemDoTeste(prazo) {
  return Math.max(MARGEM_MINIMA_MS, 2 * prazo);
}

async function montarRelogio(page, { desde, ate }) {
  await page.clock.install({ time: desde });
  if (ate !== undefined) await page.clock.pauseAt(ate);
}

async function pararRelogio(page, { em = AGORA_DOS_TESTES, prazoDoTeste = 0 } = {}) {
  const instante = new Date(em);
  const margem = margemDoTeste(prazoDoTeste);
  await montarRelogio(page, { desde: new Date(instante.getTime() - margem), ate: instante });
  return {
    instante,
    margem,
    avancar: tempo => page.clock.runFor(tempo),
  };
}

async function pararOTempoDaAba(page) {
  const sessao = await page.context().newCDPSession(page);
  await sessao.send('Emulation.setVirtualTimePolicy', { policy: 'pause' });
  return {
    avancar: async tempo => {
      const gasto = new Promise(resolver => sessao.once('Emulation.virtualTimeBudgetExpired', resolver));
      await sessao.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: tempo });
      await gasto;
    },
  };
}

async function pararORelogioDoServiceWorker(serviceWorker, em = AGORA_DOS_TESTES) {
  const instante = new Date(em).getTime();
  await serviceWorker.evaluate(parado => { Date.now = () => parado; }, instante);
  return instante;
}

module.exports = { pararRelogio, pararOTempoDaAba, montarRelogio, pararORelogioDoServiceWorker, AGORA_DOS_TESTES };
