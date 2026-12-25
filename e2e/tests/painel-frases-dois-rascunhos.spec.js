'use strict';

const { test, expect } = require('../fixtures');
const { frase, abrirPainel } = require('../apoio-do-envio');

const TREM = frase(1_700_000_000_013, 'The train arrived late again.');
const PADEIRO = frase(1_700_000_000_012, 'The baker opened at dawn.');
const BALSA = frase(1_700_000_000_011, 'The ferry left the harbour.');

const TREM_NOVO = 'The train arrived early today.';
const PADEIRO_NOVO = 'The baker opened at noon.';

const cartao = (page, { id }) => page.locator(`#frases-lista .veio-frase[data-id="${id}"]`);
const botao = (page, qual, nome) => cartao(page, qual).getByRole('button', { name: nome, exact: true });
const campo = (page, qual) => cartao(page, qual).getByRole('textbox', { name: 'Texto da frase' });
const guardados = async extensao => Object.fromEntries((await extensao.frases()).map(f => [f.id, f.texto]));
const textos = (...frases) => Object.fromEntries(frases.map(f => [f.id, f.texto]));

async function escreverEm(page, qual, texto) {
  await botao(page, qual, 'Editar texto').click();
  await campo(page, qual).fill(texto);
}

test.beforeEach(async ({ page, extensao }) => {
  await extensao.gravarStorage({ frases: [TREM, PADEIRO, BALSA] });
  await abrirPainel(page, extensao);
});

test('com duas edições abertas, o texto escrito no cartão de uma Frase é gravado nela, e não na outra', async ({ page, extensao }) => {
  await botao(page, TREM, 'Editar texto').click();
  await botao(page, PADEIRO, 'Editar texto').click();
  await campo(page, TREM).fill(TREM_NOVO);
  await botao(page, TREM, 'Salvar texto').click();

  await expect.poll(() => guardados(extensao)).toEqual(textos({ ...TREM, texto: TREM_NOVO }, PADEIRO, BALSA));
  await expect(campo(page, TREM)).toHaveCount(0);
  await expect(campo(page, PADEIRO)).toHaveValue(PADEIRO.texto);
});

test('duas edições abertas guardam cada uma o seu texto, e salvar uma não joga fora o da outra', async ({ page, extensao }) => {
  await escreverEm(page, TREM, TREM_NOVO);
  await escreverEm(page, PADEIRO, PADEIRO_NOVO);
  await expect(campo(page, TREM)).toHaveValue(TREM_NOVO);

  await campo(page, PADEIRO).press('Enter');
  await expect.poll(() => guardados(extensao)).toEqual(textos(TREM, { ...PADEIRO, texto: PADEIRO_NOVO }, BALSA));
  await expect(campo(page, TREM)).toHaveValue(TREM_NOVO);

  await campo(page, TREM).press('Enter');
  await expect.poll(() => guardados(extensao)).toEqual(textos({ ...TREM, texto: TREM_NOVO }, { ...PADEIRO, texto: PADEIRO_NOVO }, BALSA));
});

for (const [como, cancelar] of [
  ['o botão Cancelar', page => botao(page, TREM, 'Cancelar').click()],
  ['Esc', page => campo(page, TREM).press('Escape')],
]) {
  test(`cancelar uma edição com ${como} não mexe na outra`, async ({ page, extensao }) => {
    await escreverEm(page, TREM, TREM_NOVO);
    await escreverEm(page, PADEIRO, PADEIRO_NOVO);

    await cancelar(page);
    await expect(campo(page, TREM)).toHaveCount(0);
    await expect(cartao(page, TREM)).toContainText(TREM.texto);
    await expect(campo(page, PADEIRO)).toHaveValue(PADEIRO_NOVO);

    await botao(page, PADEIRO, 'Salvar texto').click();
    await expect.poll(() => guardados(extensao)).toEqual(textos(TREM, { ...PADEIRO, texto: PADEIRO_NOVO }, BALSA));
  });
}

test('clicar de novo em Editar texto no cartão já aberto não joga fora o que foi escrito', async ({ page, extensao }) => {
  await escreverEm(page, TREM, TREM_NOVO);
  await botao(page, TREM, 'Editar texto').click();
  await expect(campo(page, TREM)).toHaveValue(TREM_NOVO);

  await campo(page, TREM).press('Enter');
  await expect.poll(() => guardados(extensao)).toEqual(textos({ ...TREM, texto: TREM_NOVO }, PADEIRO, BALSA));
});

test('apagar uma Frase em edição não joga fora o texto escrito na outra', async ({ page, extensao }) => {
  await escreverEm(page, TREM, TREM_NOVO);
  await escreverEm(page, PADEIRO, PADEIRO_NOVO);

  await botao(page, PADEIRO, 'Apagar frase').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar frase' }).click();
  await expect(cartao(page, PADEIRO)).toHaveCount(0);
  await expect(campo(page, TREM)).toHaveValue(TREM_NOVO);

  await campo(page, TREM).press('Enter');
  await expect.poll(() => guardados(extensao)).toEqual(textos({ ...TREM, texto: TREM_NOVO }, BALSA));
});
