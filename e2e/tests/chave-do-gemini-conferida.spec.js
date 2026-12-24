'use strict';

const { test, expect } = require('../fixtures');

const CHAVE_DO_GEMINI = 'AIzaSyD4kQ7wL2mXe9pRtB8nVfH0cJ3kQ9';

async function abrirPainel(page, extensao, endereco) {
  page.on('dialog', dialogo => {
    throw new Error(`o painel abriu um diálogo nativo: ${dialogo.message()}`);
  });
  await page.goto(extensao.url(`painel.html${endereco}`));
  await expect(page.getByRole('navigation', { name: 'Navegação do painel' })).toBeVisible();
}

const card = (page, secao) => page.locator(`#cfg-${secao}`);
const campoDaChave = page => card(page, 'chave').getByRole('textbox', { name: 'Chave do Gemini' });
const toast = page => page.locator('.veio-toast');

const cardDoPasso = page => page.locator('.bv-card');
const lista = page => page.getByRole('navigation', { name: 'Passos da configuração' });
const itemDaLista = (page, nome) => lista(page).getByRole('button', { name: new RegExp(`^${nome}`) });

test('uma chave que o Google não reconhece não é salva: o campo guarda o que foi colado e a faixa diz o que fazer', async ({ page, extensao, fakes }) => {
  fakes.gemini.recusarChave('hhh');
  await abrirPainel(page, extensao, '#configuracoes/chave');
  const chave = card(page, 'chave');

  await campoDaChave(page).fill('hhh');
  await chave.getByRole('button', { name: 'Salvar chave' }).click();

  await expect(chave.getByText('O Google recusou a chave. Confira se ela está inteira e cole de novo.')).toBeVisible();
  await expect(campoDaChave(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(campoDaChave(page)).toHaveValue('hhh');
  await expect(campoDaChave(page)).toBeFocused();
  await expect(toast(page)).toHaveCount(0);
  await expect(chave.getByText('Chave salva', { exact: true })).toHaveCount(0);
  expect(fakes.gemini.conferencias.map(c => c.chave)).toEqual(['hhh']);
  expect(fakes.gemini.chamadas).toHaveLength(0);

  await campoDaChave(page).fill(CHAVE_DO_GEMINI);
  await expect(campoDaChave(page)).not.toHaveAttribute('aria-invalid', 'true');
  await expect(chave.getByText('O Google recusou a chave.', { exact: false })).toBeHidden();
  expect((await extensao.lerStorage({ geminiApiKey: '' })).geminiApiKey).toBe('');
});

test('uma chave recusada não troca a que já estava salva', async ({ page, extensao, fakes }) => {
  fakes.gemini.recusarChave('hhh');
  await extensao.gravarStorage({ geminiApiKey: CHAVE_DO_GEMINI });
  await abrirPainel(page, extensao, '#configuracoes/chave');

  await card(page, 'chave').getByRole('button', { name: 'Trocar chave' }).click();
  await campoDaChave(page).fill('hhh');
  await campoDaChave(page).press('Enter');

  await expect(card(page, 'chave').getByText('O Google recusou a chave.', { exact: false })).toBeVisible();
  await card(page, 'chave').getByRole('button', { name: 'Cancelar' }).click();
  await expect(card(page, 'chave').locator('.cfg-corpo').getByText('AIza••••••••3kQ9')).toBeVisible();
  expect((await extensao.lerStorage('geminiApiKey')).geminiApiKey).toBe(CHAVE_DO_GEMINI);
});

test('sem resposta do Google a chave não é salva, a faixa pede para tentar de novo e a segunda tentativa salva', async ({ page, extensao, fakes }) => {
  fakes.gemini.conferenciaSemRede();
  await abrirPainel(page, extensao, '#configuracoes/chave');
  const chave = card(page, 'chave');

  await campoDaChave(page).fill(CHAVE_DO_GEMINI);
  await chave.getByRole('button', { name: 'Salvar chave' }).click();

  await expect(chave.getByText('Não deu para falar com o Google, então a chave não foi salva. Tente de novo.')).toBeVisible();
  await expect(campoDaChave(page)).toHaveValue(CHAVE_DO_GEMINI);
  await expect(toast(page)).toHaveCount(0);
  expect((await extensao.lerStorage({ geminiApiKey: '' })).geminiApiKey).toBe('');

  await chave.getByRole('button', { name: 'Salvar chave' }).click();
  await expect(toast(page)).toHaveText('Chave do Gemini salva');
  await expect(chave.getByText('Chave salva', { exact: true })).toBeVisible();
  expect((await extensao.lerStorage('geminiApiKey')).geminiApiKey).toBe(CHAVE_DO_GEMINI);
  expect(fakes.gemini.conferencias.map(c => c.chave)).toEqual([CHAVE_DO_GEMINI, CHAVE_DO_GEMINI]);
});

test('enquanto o Google confere, o botão diz “Conferindo a chave…” e um segundo clique não repete o pedido', async ({ page, extensao, fakes }) => {
  await abrirPainel(page, extensao, '#configuracoes/chave');
  const chave = card(page, 'chave');
  let soltar;
  const segurada = new Promise(resolve => { soltar = resolve; });
  await page.route('https://generativelanguage.googleapis.com/v1beta/models*', async rota => {
    await segurada;
    await rota.fallback();
  });

  await campoDaChave(page).fill(CHAVE_DO_GEMINI);
  const salvar = chave.getByRole('button', { name: 'Salvar chave' });
  await salvar.click();
  const conferindo = chave.getByRole('button', { name: 'Conferindo a chave…' });
  await expect(conferindo).toBeVisible();
  await conferindo.evaluate(botao => botao.click());
  soltar();

  await expect(toast(page)).toHaveText('Chave do Gemini salva');
  expect((await extensao.lerStorage('geminiApiKey')).geminiApiKey).toBe(CHAVE_DO_GEMINI);
  expect(fakes.gemini.conferencias).toHaveLength(1);
});

test('passo 8: uma chave que o Google não reconhece não é salva e o passo continua faltando', async ({ page, extensao, fakes }) => {
  fakes.gemini.recusarChave('hhh');
  await page.goto(extensao.url('painel.html#boas-vindas/chave'));
  await expect(cardDoPasso(page).getByRole('heading', { level: 2 })).toBeVisible();

  await cardDoPasso(page).getByRole('textbox', { name: 'Chave do Gemini' }).fill('hhh');
  await cardDoPasso(page).getByRole('button', { name: 'Salvar chave', exact: true }).click();

  await expect(cardDoPasso(page)).toContainText('O Google recusou a chave. Confira se ela está inteira e cole de novo.');
  await expect(cardDoPasso(page)).not.toContainText('Chave salva');
  await expect(page.locator('.veio-toast')).toHaveCount(0);
  await expect(itemDaLista(page, 'Adicionar a chave do Gemini')).not.toHaveAccessibleName(/feito/);
  expect((await extensao.lerStorage({ geminiApiKey: '' })).geminiApiKey).toBe('');
});
