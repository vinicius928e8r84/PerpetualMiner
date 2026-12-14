'use strict';

const { test, expect } = require('../fixtures');

const card = page => page.locator('.bv-card');
const campoRapido = page => card(page).getByRole('textbox', { name: 'Cole ou escreva uma frase' });
const confirmacao = page => card(page).getByRole('status');

async function abrirOPasso1(page, extensao) {
  await page.goto(extensao.url('painel.html#boas-vindas/minerar'));
  await expect(campoRapido(page)).toBeVisible();
}

async function minerar(page, frase) {
  await campoRapido(page).fill(frase);
  await campoRapido(page).press('Enter');
}

async function textosGuardados(extensao) {
  return (await extensao.frases()).map(f => f.texto).sort();
}

async function recusarODisco(extensao) {
  await extensao.serviceWorker.evaluate(() => {
    globalThis.gravarDeVerdade = chrome.storage.local.set.bind(chrome.storage.local);
    chrome.storage.local.set = () => { throw new Error('QUOTA_BYTES quota exceeded'); };
  });
  return () => extensao.serviceWorker.evaluate(() => { chrome.storage.local.set = globalThis.gravarDeVerdade; });
}

test('passo 1: minerar pelo campo diz na tela qual frase foi minerada (#1088)', async ({ page, extensao }) => {
  await abrirOPasso1(page, extensao);
  await expect(confirmacao(page)).toHaveText('');

  await minerar(page, 'Break a leg');

  await expect(confirmacao(page)).toHaveText('Frase minerada: “Break a leg”');
  expect(await textosGuardados(extensao)).toEqual(['Break a leg']);
});

test('passo 1: a confirmação some quando a pessoa volta a escrever', async ({ page, extensao }) => {
  await abrirOPasso1(page, extensao);
  await minerar(page, 'Break a leg');
  await expect(confirmacao(page)).toHaveText('Frase minerada: “Break a leg”');

  await campoRapido(page).fill('Piece of cake');

  await expect(confirmacao(page)).toHaveText('');
  expect(await textosGuardados(extensao)).toEqual(['Break a leg']);
});

test('passo 1: a segunda frase minerada troca a confirmação pela nova', async ({ page, extensao }) => {
  await abrirOPasso1(page, extensao);
  await minerar(page, 'Break a leg');
  await expect(confirmacao(page)).toHaveText('Frase minerada: “Break a leg”');

  await minerar(page, 'Piece of cake');

  await expect(confirmacao(page)).toHaveText('Frase minerada: “Piece of cake”');
  expect(await textosGuardados(extensao)).toEqual(['Break a leg', 'Piece of cake']);
});

test('passo 1: com o disco recusando, não há confirmação (só a falha)', async ({ page, extensao }) => {
  await abrirOPasso1(page, extensao);
  const devolverODisco = await recusarODisco(extensao);

  await minerar(page, 'Break a leg');

  await expect(card(page).getByRole('alert')).toContainText('Não deu para minerar a frase');
  await expect(confirmacao(page)).toHaveText('');
  await devolverODisco();
  expect(await textosGuardados(extensao)).toEqual([]);
});
