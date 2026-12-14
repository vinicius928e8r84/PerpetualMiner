'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal, estadoFinalEm } = require('../estado-final');

const card = page => page.locator('#cfg-ia');
const coluna = page => card(page).getByRole('region', { name: /Conta do ChatGPT/ });
const continuar = page => coluna(page).getByRole('button', { name: 'Continuar com o ChatGPT' });
const faixa = page => card(page).getByRole('alert');
const acoesDoAbridor = fakes => fakes.abridor.pedidos().map(p => p.mensagem.acao).filter(acao => acao !== 'conferir');

const SEM_CONEXAO = 'Conta do ChatGPT: A Conexão com o Anki não respondeu, e é ela que guarda o login. Ligue-a e tente de novo.';

async function abrirComOAnkiFechado({ page, extensao, fakes }) {
  fakes.abridor.definirConserto('anki_fechado');
  await extensao.gravarStorage({ pm_anki_ja_conectou: true });
  await page.goto(extensao.url('painel.html#configuracoes/ia'));
  await expect(page.locator('.shell-ponto')).toHaveAttribute('data-estado', 'ligada');
  await expect(coluna(page)).toBeVisible();
  fakes.anki.desligar();
}

test.describe('com a permissão do abridor', () => {
  test.use({ permissaoDoAbridor: true });

  test('o Anki fechado: a faixa do ChatGPT traz Abrir o Anki, que o abre, e a faixa some quando a Conexão volta', async ({ page, extensao, fakes }) => {
    await abrirComOAnkiFechado({ page, extensao, fakes });

    await continuar(page).click();
    await expect(faixa(page)).toContainText(SEM_CONEXAO);
    await expect(faixa(page).getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
    await faixa(page).getByRole('button', { name: 'Abrir o Anki' }).click();

    await expect.poll(() => acoesDoAbridor(fakes)).toEqual(['consertar', 'abrir']);
    fakes.anki.ligar();
    await expect(faixa(page)).toHaveCount(0, { timeout: 10_000 });
    await expect(continuar(page)).toBeVisible();
    expect(fakes.chatgpt.abertas).toHaveLength(0);

    await estadoFinal(extensao, { pm_anki_ja_conectou: true });
    await estadoFinalEm('o login do ChatGPT na Conexão', () => fakes.anki.chatgpt.situacao(), 'desconectada');
  });
});

test('quem nunca ligou a Conexão não vê Abrir o Anki na faixa: não há o que abrir ainda', async ({ page, extensao, fakes }) => {
  fakes.anki.desligar();
  await page.goto(extensao.url('painel.html#configuracoes/ia'));
  await expect(coluna(page)).toBeVisible();

  await continuar(page).click();
  await expect(faixa(page)).toContainText(SEM_CONEXAO);
  await expect(faixa(page).getByRole('button', { name: 'Abrir o Anki' })).toHaveCount(0);

  expect(acoesDoAbridor(fakes)).toEqual([]);
  await estadoFinalEm('o login do ChatGPT na Conexão', () => fakes.anki.chatgpt.situacao(), 'desconectada');
});

test('com a Conexão ligada, uma falha do login não oferece Abrir o Anki: o Anki está aberto', async ({ page, extensao, fakes }) => {
  fakes.chatgpt.responderAoEntrarComAUrl('https://evil.exemplo/api/accounts/authorize?state=x');
  await extensao.gravarStorage({ pm_anki_ja_conectou: true });
  await page.goto(extensao.url('painel.html#configuracoes/ia'));
  await expect(page.locator('.shell-ponto')).toHaveAttribute('data-estado', 'ligada');

  await continuar(page).click();
  await expect(faixa(page)).toContainText('Conta do ChatGPT: Não deu para entrar com o ChatGPT. Tente de novo.');
  await expect(faixa(page).getByRole('button', { name: 'Abrir o Anki' })).toHaveCount(0);

  expect(acoesDoAbridor(fakes)).toEqual([]);
  await estadoFinalEm('o login do ChatGPT na Conexão', () => fakes.anki.chatgpt.situacao(), 'desconectada');
});
