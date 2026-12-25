'use strict';

const { test, expect } = require('../fixtures');

const CHAVE = 'ankiBridgePresets';
const ANTIGOS = { en: { deckName: 'CIMV' }, ru: { deckName: 'RUSSIAN' } };
const baralhoEscolhido = page => page.getByRole('combobox', { name: 'Baralho' });

async function abrirAjustes(page, extensao, gravado) {
  await extensao.gravarStorage({ pm_anki_ja_conectou: true, [CHAVE]: gravado });
  await page.goto(extensao.url('painel.html#anki/ajustes'));
  await expect(baralhoEscolhido(page)).toBeVisible();
}

test('o baralho filtrado já escolhido aparece como filtrado, e não como fora do Anki', async ({ page, extensao, fakes }) => {
  fakes.anki.responder('POST', '/anki/decks', async () => ({ json: { decks: ['Inglês'], filtered: ['Estudo extra'] } }));
  await abrirAjustes(page, extensao, { en: { deckName: 'Estudo extra' } });

  await expect(baralhoEscolhido(page).locator('option:checked')).toHaveText('Estudo extra · filtrado, não recebe cartões');
  await expect(baralhoEscolhido(page).locator('option')).toHaveText([
    'Inglês', 'Estudo extra · filtrado, não recebe cartões', 'PerpetualMiner › Inglês · não está no Anki',
  ]);
});

test('quem gravou CIMV e RUSSIAN e os tem como filtrados os mantém, sem ouvir que não existem', async ({ page, extensao, fakes }) => {
  fakes.anki.responder('POST', '/anki/decks', async () => ({ json: { decks: ['Inglês'], filtered: ['CIMV', 'RUSSIAN'] } }));
  await abrirAjustes(page, extensao, ANTIGOS);

  await expect(baralhoEscolhido(page).locator('option:checked')).toHaveText('CIMV · filtrado, não recebe cartões');
  await expect(page.locator('.veio-toast')).toHaveCount(0);
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toEqual(ANTIGOS);
});
