'use strict';

const { test, expect } = require('../fixtures');

const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';
const AGORA = new Date('2026-09-18T12:00:00');

const fotoFixa = { animations: 'disabled' };

const DOIS_GUARDADOS = {
  pm_relatos_guardados: {
    relatos: [{ id: 'guardado-0', corpo: { descricao: 'primeiro' } }, { id: 'guardado-1', corpo: { descricao: 'segundo' } }],
    esperarAte: null,
  },
};

const reportar = page => page.getByRole('banner').getByRole('button', { name: 'Reportar' });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });

async function abrirPopup(page, extensao, guardado = {}) {
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: 340, height: 600 });
  await extensao.gravarStorage(guardado);
  await page.goto(extensao.url('popup/popup.html'));
  await expect(reportar(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('o selo com 2 relatos guardados e a linha "2 relatos guardados · Tentar agora"', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPopup(page, extensao, DOIS_GUARDADOS);
  await expect(reportar(page).locator('.relato-selo')).toHaveText('2');

  await expect(page).toHaveScreenshot('relato-popup-guardados.png', fotoFixa);
});

test('o selo e a linha no tema claro', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPopup(page, extensao, { ...DOIS_GUARDADOS, pm_tema: 'claro' });
  await expect(reportar(page).locator('.relato-selo')).toHaveText('2');

  await expect(page).toHaveScreenshot('relato-popup-guardados-claro.png', fotoFixa);
});

test('a caixinha dentro do popup na primeira vez, com o consentimento', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPopup(page, extensao);
  await reportar(page).click();
  await expect(caixinha(page)).toBeVisible();

  await expect(page).toHaveScreenshot('relato-popup-caixinha.png', fotoFixa);
});

test('a caixinha escrita dentro do popup', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPopup(page, extensao, { pm_relato_consentido: true });
  await reportar(page).click();
  await caixinha(page).getByRole('textbox').fill('O limite do inglês não muda quando eu digito.');

  await expect(page).toHaveScreenshot('relato-popup-caixinha-escrita.png', fotoFixa);
});
