'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');

const DUAS_VOLTAS_MS = 2500;

async function atualizarAExtensao(extensao) {
  const fechou = extensao.serviceWorker.waitForEvent('close');
  await extensao.serviceWorker.evaluate(() => chrome.runtime.reload()).catch(() => {});
  await fechou;
}

const hospedeiros = page => page.locator('perpetualminer-overlay');

// Exceção de teste: sem-estado-guardado
test('relato #1075: com a extensão atualizada, o player que aparece depois não ganha um botão sem estilo', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('sem-video.html'));
  await atualizarAExtensao(extensao);

  await page.evaluate(() => {
    const player = document.createElement('div');
    player.style.cssText = 'position: relative; width: 640px; height: 360px;';
    player.append(document.createElement('video'));
    document.body.append(player);
  });

  await page.waitForTimeout(DUAS_VOLTAS_MS);
  await expect(hospedeiros(page)).toHaveCount(0);
});

// Exceção de teste: sem-estado-guardado
test('relato #1075: com a extensão atualizada, o player que recria o lugar do vídeo não leva o botão sem estilo', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await atualizarAExtensao(extensao);

  await page.evaluate(() => {
    const novo = document.createElement('div');
    novo.className = 'player';
    novo.style.cssText = 'position: relative; width: 640px; height: 360px;';
    novo.append(document.createElement('video'));
    document.querySelector('.player').replaceWith(novo);
  });

  await page.waitForTimeout(DUAS_VOLTAS_MS);
  await expect(hospedeiros(page)).toHaveCount(0);
});

// Exceção de teste: sem-estado-guardado
test('relato #1075: sem a extensão atualizada, o player que recria o lugar do vídeo continua com o botão estilizado', async ({ page, paginas }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();

  await page.evaluate(() => {
    const novo = document.createElement('div');
    novo.className = 'player';
    novo.style.cssText = 'position: relative; width: 640px; height: 360px;';
    novo.append(document.createElement('video'));
    document.querySelector('.player').replaceWith(novo);
  });

  const botao = botaoFlutuante(page);
  await expect(botao).toBeVisible();
  expect(Math.round((await botao.boundingBox()).width)).toBe(46);
});
