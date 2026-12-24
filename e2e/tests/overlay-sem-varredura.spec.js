'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');

const ANOTAR_AS_VOLTAS = `(() => {
  const pedir = Document.prototype.querySelectorAll;
  const voltas = globalThis.__voltasDaPagina = [];
  let volta = null;
  Document.prototype.querySelectorAll = function (seletor) {
    if (!volta) {
      voltas.push(volta = []);
      queueMicrotask(() => { volta = null; });
    }
    volta.push(seletor);
    return pedir.call(this, seletor);
  };
})()`;

async function anotarVoltasDoContentScript(page, context, extensao, ir) {
  const cdp = await context.newCDPSession(page);
  const avaliar = async (contextId, expression) => (await cdp.send('Runtime.evaluate', { contextId, returnByValue: true, expression })).result.value;
  const mundos = [];
  cdp.on('Runtime.executionContextCreated', ({ context: mundo }) => {
    if (mundo.origin !== `chrome-extension://${extensao.id}`) return;
    mundos.push({ id: mundo.id, anotando: avaliar(mundo.id, ANOTAR_AS_VOLTAS) });
  });
  await cdp.send('Runtime.enable');
  await ir();
  const doContentScript = mundos.at(-1);
  await doContentScript.anotando;
  return () => avaliar(doContentScript.id, 'globalThis.__voltasDaPagina');
}

const DUAS_VOLTAS_MS = 1600;
const pedeLegenda = volta => volta.some(seletor => seletor !== 'video');

// Exceção de teste: sem-estado-guardado
test('com a mineração automática desligada, a legenda é lida uma vez, pela procura da fonte, e depois o content script só procura o vídeo', async ({ page, context, paginas, extensao }) => {
  const lerVoltas = await anotarVoltasDoContentScript(page, context, extensao, async () => {
    await page.goto(paginas.url('player.html'));
    await expect(botaoFlutuante(page)).toBeVisible();
  });
  await expect.poll(async () => (await lerVoltas()).some(pedeLegenda)).toBe(true);
  const ateAProcura = (await lerVoltas()).length;

  await page.waitForTimeout(DUAS_VOLTAS_MS);

  const voltas = await lerVoltas();
  expect(voltas.slice(ateAProcura).flat()).toContain('video');
  expect(voltas.filter(pedeLegenda)).toHaveLength(1);
});

// Exceção de teste: sem-estado-guardado
test('com os dois idiomas ligados, a legenda continua sendo lida: o contador do botão é o do idioma dela', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 5 } } });
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();

  await expect(page.locator('perpetualminer-overlay .pm-contador')).toHaveText('0/20');
});
