'use strict';

const { test, expect } = require('../fixtures');
const { semearComoNoPrototipo, abrirConfiguracoes } = require('../apoio-das-configuracoes');

const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';

async function recusarOApagarTudo({ page, extensao, fakes }, { largura, altura }) {
  await semearComoNoPrototipo(extensao, fakes);
  fakes.anki.desligar();
  await abrirConfiguracoes(page, extensao, '#configuracoes/perigo', { largura, altura });
  await page.locator('#cfg-perigo').getByRole('button', { name: /^Apagar todas as/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /^Apagar .* frases$/ }).click();
  await expect(page.locator('#cfg-perigo').getByRole('alert')).toContainText('Não deu para apagar agora');
}

test('Apagar tudo recusado: a Conexão não responde', async ({ page, extensao, fakes }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await recusarOApagarTudo({ page, extensao, fakes }, { largura: 1280, altura: 800 });

  await expect(page).toHaveScreenshot('apagar-tudo-recusado-conexao-fora.png', { animations: 'disabled' });
});

test('Apagar tudo recusado na janela estreita', async ({ page, extensao, fakes }) => {
  await recusarOApagarTudo({ page, extensao, fakes }, { largura: 390, altura: 844 });

  await expect(page).toHaveScreenshot('apagar-tudo-recusado-conexao-fora-estreita.png', { animations: 'disabled' });
});
