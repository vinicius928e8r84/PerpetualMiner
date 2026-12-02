'use strict';

const { test, expect } = require('../fixtures');

const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';
const AGORA = new Date('2026-09-18T12:00:00');

const fotoFixa = { animations: 'disabled' };

async function abrirPainel(page, extensao, largura) {
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: largura, height: 800 });
  await page.goto(extensao.url('painel.html#frases'));
  await expect(page.getByRole('button', { name: /Reportar bug/ })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });

async function abrirACaixinha(page) {
  await page.getByRole('button', { name: /Reportar bug/ }).click();
  await expect(caixinha(page)).toBeVisible();
}

test('o item Reportar bug no pé da lateral, com a sidebar larga', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPainel(page, extensao, 1280);

  await expect(page).toHaveScreenshot('relato-item-larga.png', fotoFixa);
});

test('a caixinha do relato na primeira vez, com o consentimento, com a sidebar larga', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPainel(page, extensao, 1280);
  await abrirACaixinha(page);

  await expect(page).toHaveScreenshot('relato-caixinha-larga.png', fotoFixa);
});

test('a caixinha do relato escrita, com a sidebar larga', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await abrirPainel(page, extensao, 1280);
  await abrirACaixinha(page);
  await caixinha(page).getByRole('textbox').fill('A legenda sumiu depois de pausar o vídeo.');

  await expect(page).toHaveScreenshot('relato-caixinha-escrita-larga.png', fotoFixa);
});

test('o aviso Relato enviado com Ver, com a sidebar larga', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await abrirPainel(page, extensao, 1280);
  await abrirACaixinha(page);
  await caixinha(page).getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();

  await expect(page).toHaveScreenshot('relato-enviado-larga.png', fotoFixa);
});

test('o item Reportar bug no pé da lateral, com a sidebar trilho', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPainel(page, extensao, 900);

  await expect(page).toHaveScreenshot('relato-item-trilho.png', fotoFixa);
});

test('a caixinha do relato na primeira vez, com o consentimento, com a sidebar trilho', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPainel(page, extensao, 900);
  await abrirACaixinha(page);

  await expect(page).toHaveScreenshot('relato-caixinha-trilho.png', fotoFixa);
});

test('a caixinha do relato escrita, com a sidebar trilho', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await abrirPainel(page, extensao, 900);
  await abrirACaixinha(page);
  await caixinha(page).getByRole('textbox').fill('A legenda sumiu depois de pausar o vídeo.');

  await expect(page).toHaveScreenshot('relato-caixinha-escrita-trilho.png', fotoFixa);
});

test('o aviso Relato enviado com Ver, com a sidebar trilho', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await abrirPainel(page, extensao, 900);
  await abrirACaixinha(page);
  await caixinha(page).getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();

  await expect(page).toHaveScreenshot('relato-enviado-trilho.png', fotoFixa);
});
