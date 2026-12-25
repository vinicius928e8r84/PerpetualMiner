'use strict';

const { test, expect } = require('../fixtures');
const { frase, abrirPainel, cartao } = require('../apoio-do-envio');

const PADEIRO = frase(1_700_000_000_002, 'The baker opened at dawn.');
const TREM = frase(1_700_000_000_003, 'The train arrived late again.');
const CHEGOU = 'A new line was mined meanwhile.';
const CHEGOU_DEPOIS = 'Another line came right after.';

const campo = page => page.getByRole('textbox', { name: 'Texto da frase' });

async function editarOPadeiro(page, extensao) {
  await extensao.gravarStorage({ frases: [TREM, PADEIRO] });
  await abrirPainel(page, extensao);
  await cartao(page, PADEIRO.texto).getByRole('button', { name: 'Editar texto' }).click();
  await expect(campo(page)).toBeFocused();
}

const textosGuardados = async extensao => (await extensao.frases()).map(f => f.texto).sort();

async function chegaUmaFrase(page, texto = CHEGOU) {
  await page.evaluate(t => chrome.runtime.sendMessage({
    type: 'MINERAR', texto: t, origem: 'manual', idioma: 'Inglês',
  }), texto);
  await expect(cartao(page, texto)).toBeVisible();
}

test('chegam duas Frases no meio da edição: o cursor e o texto digitado ficam onde estavam', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.press('Home');
  await page.keyboard.type('Yesterday');

  await chegaUmaFrase(page);

  await expect(campo(page)).toHaveValue(`Yesterday${PADEIRO.texto}`);
  await page.keyboard.type(' morning ');
  await expect(campo(page)).toHaveValue(`Yesterday morning ${PADEIRO.texto}`);

  await chegaUmaFrase(page, CHEGOU_DEPOIS);

  await page.keyboard.type('early, ');
  await expect(campo(page)).toHaveValue(`Yesterday morning early, ${PADEIRO.texto}`);
  await page.keyboard.press('Enter');
  await expect.poll(() => textosGuardados(extensao)).toEqual([CHEGOU, CHEGOU_DEPOIS, TREM.texto, `Yesterday morning early, ${PADEIRO.texto}`].sort());
});

test('chega uma Frase com um pedaço do texto selecionado: a seleção continua e o que se digita a troca', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.press('Home');
  for (let i = 0; i < 'The baker'.length; i++) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < 'baker'.length; i++) await page.keyboard.press('Shift+ArrowLeft');

  await chegaUmaFrase(page);

  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.type('florist');
  await expect(campo(page)).toHaveValue('The bflorist opened at dawn.');
  await page.keyboard.press('Enter');
  await expect.poll(() => textosGuardados(extensao)).toEqual([CHEGOU, TREM.texto, 'The bflorist opened at dawn.'].sort());
});

test('abrir a edição de outra Frase fecha a anterior: o que se digita e salva é só da que está aberta', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.type(' Nobody came.');

  await cartao(page, TREM.texto).getByRole('button', { name: 'Editar texto' }).click();

  await expect(campo(page)).toHaveCount(1);
  await expect(campo(page)).toHaveValue(TREM.texto);
  await expect(campo(page)).toBeFocused();
  await expect(cartao(page, PADEIRO.texto).getByRole('button', { name: 'baker', exact: true })).toBeVisible();

  await chegaUmaFrase(page);
  await page.keyboard.type(' Nobody left.');
  await expect(campo(page)).toHaveValue(`${TREM.texto} Nobody left.`);
  await page.keyboard.press('Enter');
  await expect.poll(() => textosGuardados(extensao)).toEqual([CHEGOU, PADEIRO.texto, `${TREM.texto} Nobody left.`].sort());
});

test('abrir de novo uma edição cancelada mostra o texto da Frase, sem o que foi digitado antes', async ({ page, extensao }) => {
  await editarOPadeiro(page, extensao);
  await page.keyboard.type(' Nobody came.');
  await chegaUmaFrase(page);
  await page.keyboard.press('Escape');

  await cartao(page, PADEIRO.texto).getByRole('button', { name: 'Editar texto' }).click();

  await expect(campo(page)).toHaveValue(PADEIRO.texto);
  await page.keyboard.type(' Nobody left.');
  await page.keyboard.press('Enter');
  await expect.poll(() => textosGuardados(extensao)).toEqual([CHEGOU, TREM.texto, `${PADEIRO.texto} Nobody left.`].sort());
});
