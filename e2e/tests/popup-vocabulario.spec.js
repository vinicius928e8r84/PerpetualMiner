'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { leituraDoVocabulario: leitura } = require('../leitura-do-vocabulario');

const DEN = 'PerpetualMiner::Inglês', DRU = 'PerpetualMiner::Russo';
const POPUP = 'popup/popup.html';
const ONTEM = () => Date.now() - 24 * 60 * 60 * 1000;

const selo = page => page.getByText(/^Vocabulário de /);
const espera = page => page.locator('.popup-azulejo__espera:visible');

const ligar = (extensao, { en, ru }) => extensao.gravarStorage({
  pm_auto_miner_settings: { en: { enabled: en, dailyLimit: 20 }, ru: { enabled: ru, dailyLimit: 20 } },
});

test('o Anki abriu uma vez: o idioma ligado que ainda não teve legenda já tem leitura, e não espera mais o Anki', async ({ page, extensao, fakes }) => {
  await ligar(extensao, { en: true, ru: true });
  await extensao.gravarStorage({ pm_auto_keyword_vocab_en: leitura(DEN, ONTEM()) });
  await page.goto(extensao.url(POPUP));
  await estadoFinal(extensao, { pm_auto_keyword_vocab_ru: { deckName: DRU } });

  fakes.anki.desligar();
  await page.reload();
  await expect(selo(page)).toHaveText(/^Vocabulário de ontem, /);
  await expect(espera(page)).toHaveCount(0);
});

test('o Anki aberto não lê o Vocabulário do idioma desligado, nem relê o que já tem leitura', async ({ page, extensao, fakes }) => {
  await ligar(extensao, { en: false, ru: true });
  await page.goto(extensao.url(POPUP));
  await estadoFinal(extensao, { pm_auto_keyword_vocab_ru: { deckName: DRU } });
  await page.reload();
  await expect.poll(() => fakes.anki.requisicoes.filter(r => r.caminho === '/health').length).toBeGreaterThan(1);
  await expect(page.locator('.popup-azulejo')).toHaveCount(2);

  await estadoFinal(extensao, { pm_auto_keyword_vocab_en: null });
  expect(fakes.anki.requisicoes.filter(r => r.caminho === '/anki/vocabulary').map(r => r.dados.lang)).toEqual(['ru']);
});
