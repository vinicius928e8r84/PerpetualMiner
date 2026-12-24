'use strict';

const { test, expect } = require('../fixtures');

const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';
const AGORA = new Date('2026-09-18T12:00:00');
const JANELA = { width: 1166, height: 678 };
const NOME_DO_CIRCULO = 'Sem suporte · Minere a seleção ou peça o site';

const fotoFixa = { animations: 'disabled' };
const player = page => page.locator('.player');
const circulo = page => page.getByRole('button', { name: NOME_DO_CIRCULO, exact: true });

async function abrirSemSuporte(page, paginas) {
  await page.setViewportSize(JANELA);
  await page.goto(paginas.url('player-sem-legenda.html'));
  await page.evaluate(() => {
    for (const no of document.querySelectorAll('.player, video')) {
      no.style.width = '1118px';
      no.style.height = '630px';
    }
  });
  await expect(page.getByRole('button', { name: 'Minerar legenda (Alt+S)' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press('Alt+KeyS');
  await expect(page.getByText('Ligue as legendas do player e tente de novo.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(circulo(page)).toBeVisible();
}

async function abrirOPopupAtrasDa(page, context, extensao, guardado = {}) {
  await extensao.gravarStorage(guardado);
  const esperando = context.waitForEvent('page');
  await extensao.serviceWorker.evaluate(async endereco => {
    const [aba] = await chrome.tabs.query({ url: endereco });
    await chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html'), active: false, windowId: aba.windowId });
  }, page.url());
  const popup = await esperando;
  await popup.clock.setFixedTime(AGORA);
  await popup.setViewportSize({ width: 340, height: 600 });
  await expect(popup.getByText('Este site ainda não tem suporte.')).toBeVisible();
  await popup.evaluate(() => document.fonts.ready);
  return popup;
}

test('o círculo com o ponto âmbar no lugar do botão de minerar', async ({ page, paginas }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirSemSuporte(page, paginas);
  await page.mouse.move(0, 0);

  await expect(player(page)).toHaveScreenshot('site-sem-suporte-circulo.png', fotoFixa);
});

test('o círculo com o mouse: o nome "Sem suporte · Minere a seleção ou peça o site"', async ({ page, paginas }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirSemSuporte(page, paginas);
  await circulo(page).hover();
  await expect(circulo(page).locator('.pm-sem-suporte__nome')).toBeVisible();

  await expect(player(page)).toHaveScreenshot('site-sem-suporte-circulo-nome.png', fotoFixa);
});

test('a caixinha "Pedir este site" no vídeo, com a descrição começando por "Site sem suporte"', async ({ page, paginas, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await abrirSemSuporte(page, paginas);
  await circulo(page).click();
  await expect(page.getByRole('dialog', { name: 'Pedir este site' })).toBeVisible();

  await expect(player(page)).toHaveScreenshot('site-sem-suporte-caixinha.png', fotoFixa);
});

test('o popup nessa aba começa pelo aviso, com um botão só e sem o Reportar do cabeçalho', async ({ page, context, paginas, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirSemSuporte(page, paginas);
  const popup = await abrirOPopupAtrasDa(page, context, extensao);

  await expect(popup).toHaveScreenshot('site-sem-suporte-popup.png', fotoFixa);
});

test('o aviso do popup no tema claro', async ({ page, context, paginas, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirSemSuporte(page, paginas);
  const popup = await abrirOPopupAtrasDa(page, context, extensao, { pm_tema: 'claro' });

  await expect(popup).toHaveScreenshot('site-sem-suporte-popup-claro.png', fotoFixa);
});
