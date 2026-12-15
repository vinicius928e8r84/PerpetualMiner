'use strict';

const { test, expect } = require('../fixtures');
const { INGLESAS } = require('../apoio-do-envio');

const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const [MAIS_RECENTE] = INGLESAS;

const passo = page => page.locator('.bv-envio');

test('ao abrir o passo, “Enviando…” aparece na hora, sem esperar a configuração carregar (#1171)', async ({ page, extensao }) => {
  await extensao.gravarStorage({ frases: [MAIS_RECENTE], pm_auto_miner_settings: SO_O_INGLES });
  await page.addInitScript(() => {
    chrome.storage.local.get = () => new Promise(() => {});
  });
  await page.goto(extensao.url('painel.html#boas-vindas/envio'));

  await expect(passo(page)).toContainText('Enviando…');
  await expect(passo(page)).toHaveAttribute('data-estado', 'enviando');
});
