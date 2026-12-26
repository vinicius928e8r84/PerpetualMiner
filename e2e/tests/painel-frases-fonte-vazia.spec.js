'use strict';

const { test, expect } = require('../fixtures');

const UID = 'uid-fonte-vazia';
const HOJE = new Date().toLocaleDateString('pt-BR');
const frase = (id, texto, streaming) => ({ id, texto, data: HOJE, streaming, idioma: 'Inglês' });
const FAROL = frase(1, 'A page about lighthouses.', 'pdf');
const BALSA = frase(2, 'The ferry left the harbour.', 'netflix');
const PADEIRO = frase(3, 'The baker opened at dawn.', 'netflix');

const cartoes = page => page.locator('#frases-lista .veio-frase');
const filtroDeFonte = page => page.getByRole('combobox', { name: 'Fonte', exact: true });
const fontesOferecidas = page => filtroDeFonte(page).locator('option');

async function abrirComConta(page, extensao, fakes) {
  const frases = [PADEIRO, BALSA, FAROL];
  await extensao.semearSessao({ uid: UID });
  await extensao.gravarStorage({ frases, pm_migrated: UID });
  fakes.google.gravarFrases(UID, frases);
  await page.goto(extensao.url('painel.html#frases'));
  await expect(page.locator('#shell-chip')).toContainText('Sincronizado');
  await expect(fontesOferecidas(page)).toHaveText(['Todas as fontes', 'Netflix', 'PDF']);
}

async function apagar(page, { texto }) {
  await cartoes(page).filter({ hasText: texto }).getByRole('button', { name: 'Apagar frase', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar frase' }).click();
}

const textosGravados = async extensao => (await extensao.frases()).map(f => f.texto).sort();

test('com a conta conectada, apagar a última Frase de uma Fonte tira a Fonte do filtro', async ({ page, extensao, fakes }) => {
  await abrirComConta(page, extensao, fakes);
  await apagar(page, FAROL);
  await expect(cartoes(page)).toHaveText([/baker/, /ferry/]);
  await expect(fontesOferecidas(page)).toHaveText(['Todas as fontes', 'Netflix']);
  expect(await textosGravados(extensao)).toEqual([PADEIRO.texto, BALSA.texto]);
});

test('com a conta conectada, a Fonte escolhida que fica vazia volta para Todas as fontes e mostra as outras Frases', async ({ page, extensao, fakes }) => {
  await abrirComConta(page, extensao, fakes);
  await filtroDeFonte(page).selectOption({ label: 'PDF' });
  await expect(cartoes(page)).toHaveText([/lighthouses/]);
  await apagar(page, FAROL);
  await expect(cartoes(page)).toHaveText([/baker/, /ferry/]);
  await expect(filtroDeFonte(page)).toHaveValue('all');
  await expect(fontesOferecidas(page)).toHaveText(['Todas as fontes', 'Netflix']);
  expect(await textosGravados(extensao)).toEqual([PADEIRO.texto, BALSA.texto]);
});

test('com a conta conectada, a Fonte escolhida que ainda tem Frase continua escolhida', async ({ page, extensao, fakes }) => {
  await abrirComConta(page, extensao, fakes);
  await filtroDeFonte(page).selectOption({ label: 'Netflix' });
  await apagar(page, BALSA);
  await expect(cartoes(page)).toHaveText([/baker/]);
  await expect(filtroDeFonte(page)).toHaveValue('netflix');
  await expect(fontesOferecidas(page)).toHaveText(['Todas as fontes', 'Netflix', 'PDF']);
  expect(await textosGravados(extensao)).toEqual([FAROL.texto, PADEIRO.texto]);
});
