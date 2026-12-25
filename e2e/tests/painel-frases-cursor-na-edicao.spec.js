'use strict';

const { test, expect } = require('../fixtures');
const { frase, abrirPainel, cartao } = require('../apoio-do-envio');

const PADEIRO = frase(1_700_000_000_002, 'The baker opened at dawn.');
const TREM = frase(1_700_000_000_003, 'The train arrived late again.');

const campo = page => page.getByRole('textbox', { name: 'Texto da frase' });

async function editarOPadeiro(page, extensao) {
  await extensao.gravarStorage({ frases: [TREM, PADEIRO] });
  await abrirPainel(page, extensao);
  await cartao(page, PADEIRO.texto).getByRole('button', { name: 'Editar texto' }).click();
  await expect(campo(page)).toBeFocused();
}

async function chegaUmaFrase(page) {
  const texto = 'A new line was mined meanwhile.';
  await page.evaluate(t => chrome.runtime.sendMessage({
    type: 'MINERAR', texto: t, origem: 'manual', idioma: 'Inglês',
  }), texto);
  await expect(cartao(page, texto)).toBeVisible();
}

test('chega uma Frase no meio da edição: o cursor e o texto digitado ficam onde estavam', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.press('Home');
  await page.keyboard.type('Yesterday');

  await chegaUmaFrase(page);

  await expect(campo(page)).toHaveValue(`Yesterday${PADEIRO.texto}`);
  await page.keyboard.type(' morning ');
  await expect(campo(page)).toHaveValue(`Yesterday morning ${PADEIRO.texto}`);
});

test('chega uma Frase com um pedaço do texto selecionado: a seleção continua e o que se digita a troca', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.press('Home');
  for (let i = 0; i < 'The baker'.length; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 'baker'.length; i++) await page.keyboard.press('Shift+ArrowLeft');

  await chegaUmaFrase(page);

  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowLeft');
  await page.keyboard.type('florist');
  await expect(campo(page)).toHaveValue('The florist opened at dawn.');
});
