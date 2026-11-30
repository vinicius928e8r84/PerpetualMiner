'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');

const FALA = 'The harbor lights came on one by one.';
const OUTRA_FALA = 'A second track says something else entirely.';
const TITULO_SEM_LEGENDA = 'Nenhuma legenda na tela';

const textos = async extensao => (await extensao.frases()).map(f => f.texto);
const feedback = page => page.getByRole('status');

async function abrirPlayer(page, url) {
  await page.goto(url);
  await expect(botaoFlutuante(page)).toBeVisible();
}

const mudarFaixas = (alvo, modos) => alvo.evaluate(modos => {
  const faixas = Array.from(document.querySelector('video').textTracks);
  modos.forEach((modo, i) => { faixas[i].mode = modo; });
}, modos);

const esperarCueAtivo = alvo => alvo.waitForFunction(() =>
  Array.from(document.querySelector('video').textTracks).some(f => f.mode === 'showing' && f.activeCues?.length));

test('com uma faixa nativa mostrando, Alt+S minera o cue ativo, sem as marcas do VTT', async ({ page, paginas, extensao }) => {
  await abrirPlayer(page, paginas.url('player-faixa-nativa.html'));
  await esperarCueAtivo(page);

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('a faixa nativa dentro de um iframe de outra origem também é minerada', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url(`player-em-iframe.html?player=${encodeURIComponent(paginas.urlCruzada('player-faixa-nativa.html'))}`));
  const player = page.frameLocator('#player');
  await expect(botaoFlutuante(player)).toBeVisible();
  await esperarCueAtivo(page.frames().find(f => f !== page.mainFrame()));

  await player.locator('video').click();
  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([FALA]);
});

test('com duas faixas, vale a que está showing', async ({ page, paginas, extensao }) => {
  await abrirPlayer(page, paginas.url('player-faixa-nativa.html'));
  await mudarFaixas(page, ['disabled', 'showing']);
  await esperarCueAtivo(page);

  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([OUTRA_FALA]);
});

test('faixa hidden ou disabled não é lida: aparece "Nenhuma legenda na tela" e nada é guardado', async ({ page, paginas, extensao }) => {
  await abrirPlayer(page, paginas.url('player-faixa-nativa.html'));
  await mudarFaixas(page, ['hidden', 'disabled']);

  await page.keyboard.press('Alt+KeyS');

  await expect(feedback(page)).toContainText(TITULO_SEM_LEGENDA);
  expect(await extensao.frases()).toEqual([]);
});

test('faixa de outra origem sem crossorigin: a extensão não quebra e diz "Nenhuma legenda na tela"', async ({ page, paginas, extensao }) => {
  const faixa = paginas.url('legenda.vtt');
  await abrirPlayer(page, paginas.urlCruzada(`player-faixa-de-outra-origem.html?faixa=${encodeURIComponent(faixa)}`));

  await page.keyboard.press('Alt+KeyS');

  await expect(feedback(page)).toContainText(TITULO_SEM_LEGENDA);
  expect(await extensao.frases()).toEqual([]);
});
