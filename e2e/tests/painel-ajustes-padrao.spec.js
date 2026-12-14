'use strict';

const { test, expect } = require('../fixtures');

const CHAVE = 'ankiBridgePresets';
const AGORA = new Date('2026-09-18T12:00:00');

async function abrirAjustes(page, extensao, gravado = {}) {
  await extensao.gravarStorage({ pm_anki_ja_conectou: true, ...gravado });
  await page.clock.setFixedTime(AGORA);
  await page.goto(extensao.url('painel.html#anki/ajustes'));
  await expect(page.getByRole('form', { name: /^Ajustes de envio · / })).toBeVisible();
}

const resumo = (page, idioma) => page.locator('#ajustes-cards .ajustes-card', { has: page.getByRole('button', { name: idioma, exact: true }) }).locator('.cfg-resumo');
const baralho = page => page.getByRole('textbox', { name: 'Baralho' });

test('sem nada gravado, o Baralho é o que a Conexão cria: PerpetualMiner::Inglês e PerpetualMiner::Russo', async ({ page, extensao }) => {
  await abrirAjustes(page, extensao);

  await expect(baralho(page)).toHaveValue('PerpetualMiner::Inglês');
  await expect(resumo(page, 'Inglês')).toHaveText('PerpetualMiner › Inglês · foto real');
  await expect(resumo(page, 'Russo')).toHaveText('PerpetualMiner › Russo · foto real');
});

const ANTIGOS = { en: { deckName: 'CIMV' }, ru: { deckName: 'RUSSIAN' } };

test('quem gravou CIMV e RUSSIAN e tem esses baralhos no Anki os mantém', async ({ page, extensao, fakes }) => {
  fakes.anki.definirBaralhosDoAnki(['Default', 'CIMV', 'RUSSIAN']);
  const lida = page.waitForResponse(resposta => resposta.url().endsWith('/anki/decks') && resposta.status() === 200);
  await abrirAjustes(page, extensao, { [CHAVE]: ANTIGOS });

  await lida;
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  await expect(baralho(page)).toHaveValue('CIMV');
  await expect(resumo(page, 'Inglês')).toHaveText('CIMV · foto real');
  await expect(resumo(page, 'Russo')).toHaveText('RUSSIAN · foto real');
  await expect(page.locator('.veio-toast')).toHaveCount(0);
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toEqual(ANTIGOS);
});

test('quem gravou CIMV e RUSSIAN e o Anki não respondeu a lista de baralhos os mantém', async ({ page, extensao }) => {
  const lida = page.waitForResponse(resposta => resposta.url().endsWith('/anki/decks') && resposta.status() === 503);
  await abrirAjustes(page, extensao, { [CHAVE]: ANTIGOS });

  await lida;
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  await expect(baralho(page)).toHaveValue('CIMV');
  await expect(resumo(page, 'Inglês')).toHaveText('CIMV · foto real');
  await expect(page.locator('.veio-toast')).toHaveCount(0);
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toEqual(ANTIGOS);
});

test('quem gravou CIMV e RUSSIAN e não tem esses baralhos no Anki migra para os que a Conexão cria e é avisado', async ({ page, extensao, fakes }) => {
  fakes.anki.definirBaralhosDoAnki(['Default', 'PerpetualMiner::Inglês', 'PerpetualMiner::Russo']);
  await abrirAjustes(page, extensao, { [CHAVE]: { en: { ...ANTIGOS.en, nivel: 'avancado' }, ru: ANTIGOS.ru } });

  await expect(resumo(page, 'Inglês')).toHaveText('PerpetualMiner › Inglês · foto real');
  await expect(resumo(page, 'Russo')).toHaveText('PerpetualMiner › Russo · foto real');
  await expect(page.getByRole('combobox', { name: 'Baralho' })).toHaveValue('PerpetualMiner::Inglês');
  await expect(page.locator('.veio-toast')).toHaveText([
    'O baralho de Inglês “CIMV” não existe no seu Anki. Passou a ser “PerpetualMiner › Inglês”.',
    'O baralho de Russo “RUSSIAN” não existe no seu Anki. Passou a ser “PerpetualMiner › Russo”.',
  ]);
  const gravado = (await extensao.lerStorage(CHAVE))[CHAVE];
  expect([gravado.en.deckName, gravado.ru.deckName, gravado.en.nivel]).toEqual(['PerpetualMiner::Inglês', 'PerpetualMiner::Russo', 'avancado']);
});

test('quem escolheu um baralho que não está no Anki não o perde', async ({ page, extensao, fakes }) => {
  fakes.anki.definirBaralhosDoAnki(['Default']);
  const escolhidos = { en: { deckName: 'Inglês::Mineradas' }, ru: { deckName: 'Russo' } };
  const lida = page.waitForResponse(resposta => resposta.url().endsWith('/anki/decks') && resposta.status() === 200);
  await abrirAjustes(page, extensao, { [CHAVE]: escolhidos });

  await lida;
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)));
  await expect(resumo(page, 'Inglês')).toHaveText('Inglês › Mineradas · foto real');
  await expect(page.locator('.veio-toast')).toHaveCount(0);
  expect((await extensao.lerStorage(CHAVE))[CHAVE]).toEqual(escolhidos);
});

// Exceção de teste: sem-estado-guardado — só a forma do campo Baralho na tela.
test('uma lista de baralhos fora do formato não vira escolha: o Baralho segue um campo de texto', async ({ page, extensao, fakes }) => {
  fakes.anki.responder('POST', '/anki/decks', () => ({ json: { decks: 'nenhum' } }));
  const lida = page.waitForResponse(resposta => resposta.url().endsWith('/anki/decks') && resposta.status() === 200);
  await abrirAjustes(page, extensao, { [CHAVE]: { en: { deckName: 'CIMV' }, ru: { deckName: 'RUSSIAN' } } });

  await lida;
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 0)));
  await expect(baralho(page)).toHaveValue('CIMV');
  await expect(page.getByRole('combobox', { name: 'Baralho' })).toHaveCount(0);
});
