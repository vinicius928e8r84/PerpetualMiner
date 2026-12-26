'use strict';

const { test, expect } = require('../fixtures');

const POPUP = 'popup/popup.html';
const CTRL_SHIFT_L = { type: 'keyboard', code: 'KeyL', altKey: false, ctrlKey: true, shiftKey: true, label: 'Ctrl+Shift+L' };

function medidasDoRodape(rodape) {
  const letras = document.createRange();
  letras.selectNodeContents(rodape.querySelector('.popup-rodape__texto').lastChild);
  const frase = letras.getBoundingClientRect();
  const botao = rodape.querySelector('button').getBoundingClientRect();
  return {
    linhas: letras.getClientRects().length,
    entreAFraseEOBotao: botao.left - frase.right,
    desnivel: Math.abs((botao.top + botao.bottom) / 2 - (frase.top + frase.bottom) / 2),
  };
}

test('o rodapé mostra o atalho de legenda gravado, e acompanha a mudança feita em Configurações', async ({ page, extensao }) => {
  await page.goto(extensao.url(POPUP));
  const rodape = page.getByRole('contentinfo');
  await expect(rodape).toContainText('Alt+S minera a legenda ou a seleção');
  await expect(rodape.locator('kbd')).toHaveText(['Alt', 'S']);

  await extensao.gravarStorage({ pm_atalho_legenda: CTRL_SHIFT_L });
  await expect(rodape.locator('kbd')).toHaveText(['Ctrl', 'Shift', 'L']);
  await expect(rodape).toContainText('Ctrl+Shift+L minera a legenda ou a seleção');
});

test('em 340 px, o rodapé cabe em uma linha, com Mudar atalho ao lado da frase', async ({ page, extensao }) => {
  await page.setViewportSize({ width: 340, height: 600 });
  await page.goto(extensao.url(POPUP));
  const rodape = page.getByRole('contentinfo');
  await expect(rodape).toContainText('Alt+S minera a legenda ou a seleção');
  await page.evaluate(() => document.fonts.ready);

  const { linhas, entreAFraseEOBotao, desnivel } = await rodape.evaluate(medidasDoRodape);
  expect(linhas).toBe(1);
  expect(entreAFraseEOBotao).toBeGreaterThanOrEqual(0);
  expect(desnivel).toBeLessThan(4);
});
