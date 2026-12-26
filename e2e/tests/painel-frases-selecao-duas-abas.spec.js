'use strict';

const { test, expect } = require('../fixtures');

const HOJE = new Date().toLocaleDateString('pt-BR');
const frase = (id, texto) => ({ id, texto, data: HOJE, streaming: 'netflix', idioma: 'Inglês' });
const FERRY = frase(1_700_000_000_001, 'The ferry left the harbour.');
const BAKER = frase(1_700_000_000_002, 'The baker opened at dawn.');
const TRAIN = frase(1_700_000_000_003, 'The train arrived late again.');

const cartoes = page => page.locator('#frases-lista .veio-frase');
const cartao = (page, { id }) => page.locator(`#frases-lista .veio-frase[data-id="${id}"]`);
const marca = (page, qual) => cartao(page, qual).getByRole('checkbox');

async function abrir(page, extensao) {
  await page.goto(extensao.url('painel.html#frases'));
  await expect(cartoes(page)).toHaveCount(3);
}

async function apagarNaOutraAba(context, extensao, qual) {
  const outra = await context.newPage();
  await abrir(outra, extensao);
  await cartao(outra, qual).getByRole('button', { name: 'Apagar frase', exact: true }).click();
  await outra.getByRole('dialog').getByRole('button', { name: 'Apagar frase' }).click();
  await expect(cartoes(outra)).toHaveCount(2);
}

test.beforeEach(async ({ page, extensao }) => {
  await extensao.gravarStorage({ frases: [TRAIN, BAKER, FERRY] });
  await abrir(page, extensao);
});

test('sem conta e duas abas: a contagem perde a Frase apagada na outra aba e guarda a que ficou', async ({ page, context, extensao }) => {
  await marca(page, BAKER).check();
  await marca(page, FERRY).check();
  await expect(page.locator('#selection-count')).toHaveText('2 selecionadas');
  await apagarNaOutraAba(context, extensao, BAKER);
  await page.bringToFront();
  await expect(cartoes(page)).toHaveCount(2);
  await expect(page.locator('#selection-count')).toHaveText('1 selecionada');
  await expect(marca(page, FERRY)).toBeChecked();
  expect((await extensao.frases()).map(f => f.id)).toEqual([TRAIN.id, FERRY.id]);
});

test('sem conta e duas abas: apagada na outra aba a única Frase marcada, a barra da seleção some', async ({ page, context, extensao }) => {
  await marca(page, BAKER).check();
  await expect(page.locator('#frases-barra')).toBeVisible();
  await apagarNaOutraAba(context, extensao, BAKER);
  await page.bringToFront();
  await expect(cartoes(page)).toHaveCount(2);
  await expect(page.locator('#frases-barra')).toBeHidden();
  expect((await extensao.frases()).map(f => f.id)).toEqual([TRAIN.id, FERRY.id]);
});
