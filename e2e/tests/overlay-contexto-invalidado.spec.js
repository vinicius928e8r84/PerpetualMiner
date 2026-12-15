'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');
const { pararOTempoDaAba } = require('../relogio-parado');

const DUAS_VOLTAS_DA_CONFERENCIA_DOS_PLAYERS_MS = 2100;

async function atualizarAExtensao(extensao) {
  const fechou = extensao.serviceWorker.waitForEvent('close');
  await extensao.serviceWorker.evaluate(() => chrome.runtime.reload()).catch(() => {});
  await fechou;
}

const hospedeiros = page => page.locator('perpetualminer-overlay');

async function recriarOLugarDoVideo(page) {
  await page.evaluate(() => {
    const novo = document.createElement('div');
    novo.className = 'player';
    novo.style.cssText = 'position: relative; width: 640px; height: 360px;';
    novo.append(document.createElement('video'));
    document.querySelector('.player').replaceWith(novo);
  });
}

// Exceção de teste: sem-estado-guardado
test('relato #1075: com a extensão atualizada, o player que aparece depois não ganha um botão sem estilo', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('sem-video.html'));
  await atualizarAExtensao(extensao);
  const tempo = await pararOTempoDaAba(page);

  await page.evaluate(() => {
    const player = document.createElement('div');
    player.style.cssText = 'position: relative; width: 640px; height: 360px;';
    player.append(document.createElement('video'));
    document.body.append(player);
  });

  await tempo.avancar(DUAS_VOLTAS_DA_CONFERENCIA_DOS_PLAYERS_MS);
  await expect(hospedeiros(page)).toHaveCount(0);
});

// Exceção de teste: sem-estado-guardado
test('relato #1075: com a extensão atualizada, o player que recria o lugar do vídeo não leva o botão sem estilo', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await atualizarAExtensao(extensao);
  const tempo = await pararOTempoDaAba(page);

  await recriarOLugarDoVideo(page);

  await tempo.avancar(DUAS_VOLTAS_DA_CONFERENCIA_DOS_PLAYERS_MS);
  await expect(hospedeiros(page)).toHaveCount(0);
});

// Exceção de teste: sem-estado-guardado
test('relato #1075: com a extensão atualizada, o atalho de legenda no player recriado não devolve o botão sem estilo', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await atualizarAExtensao(extensao);
  const tempo = await pararOTempoDaAba(page);
  await recriarOLugarDoVideo(page);
  await tempo.avancar(DUAS_VOLTAS_DA_CONFERENCIA_DOS_PLAYERS_MS);
  await page.locator('video').click();
  const atalhoTratado = page.evaluate(() => new Promise(resolver => {
    window.addEventListener('keydown', evento => {
      if (evento.code === 'KeyS') resolver(evento.defaultPrevented);
    });
  }));

  await page.keyboard.press('Alt+KeyS');

  expect(await atalhoTratado).toBe(true);
  await expect(hospedeiros(page)).toHaveCount(0);
});

// Exceção de teste: sem-estado-guardado
test('relato #1075: sem a extensão atualizada, o player que recria o lugar do vídeo continua com o botão estilizado', async ({ page, paginas }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();

  await recriarOLugarDoVideo(page);

  const botao = botaoFlutuante(page);
  await expect(botao).toBeVisible();
  expect(Math.round((await botao.boundingBox()).width)).toBe(46);
});
