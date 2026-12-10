'use strict';

const { test, expect } = require('../fixtures');

const AGORA = new Date('2026-09-18T12:00:00');
const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';
const CHAVE = 'ankiBridgePresets';
const GRAVADO = {
  en: { deckName: 'Inglês::Mineradas', imageSource: '1', ttsWordTld: 'com', ttsPhraseTld: 'co.uk', versao: 3 },
  ru: { deckName: 'Русский', imageSource: '1', ttsWordTld: 'ru', ttsPhraseTld: 'ru', versao: 1 },
};
const RESPOSTA = [
  'Pronto! A configuração fica assim:',
  '```json',
  JSON.stringify({ en: { baralho: 'Inglês::Séries', nivel: 'intermediario', imagens: 'gerada_por_ia', voz: 'feminina' }, ru: { nivel: 'avancado' } }, null, 2),
  '```',
].join('\n');

const ilha = page => page.locator('.shell-conteudo');
const cartao = page => page.locator('#ajustes-prompt');

async function conferida(page, extensao) {
  await extensao.gravarStorage({ pm_anki_ja_conectou: true, [CHAVE]: GRAVADO });
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto(extensao.url('painel.html#anki/ajustes'));
  await cartao(page).getByRole('button', { name: 'Configurar com a sua IA' }).click();
  await cartao(page).getByRole('textbox', { name: 'Resposta da IA' }).fill(RESPOSTA);
  await cartao(page).getByRole('button', { name: 'Conferir a resposta' }).click();
  await expect(cartao(page).getByRole('list', { name: 'O que vai mudar' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('a resposta conferida: o que vai mudar em cada Idioma, o que ficou de fora, Aplicar e Cancelar', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await conferida(page, extensao);

  await expect(ilha(page)).toHaveScreenshot('ajustes-por-prompt-conferida.png');
});

test('aplicada: o aviso com Desfazer no lugar da lista', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await conferida(page, extensao);
  await cartao(page).getByRole('button', { name: 'Aplicar', exact: true }).click();
  await expect(cartao(page).getByRole('button', { name: 'Desfazer' })).toBeVisible();

  await expect(ilha(page)).toHaveScreenshot('ajustes-por-prompt-aplicada.png');
});
