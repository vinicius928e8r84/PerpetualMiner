'use strict';

const { test, expect, botaoFlutuante, tocarVideo } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const DEN = 'PerpetualMiner::Inglês', DRU = 'PerpetualMiner::Russo';
const POPUP = 'popup/popup.html';

const selo = page => page.getByText(/^Vocabulário de /);
const espera = page => page.locator('.popup-azulejo__espera:visible');

const ligar = (extensao, { en, ru }) => extensao.gravarStorage({
  pm_auto_miner_settings: { en: { enabled: en, dailyLimit: 20 }, ru: { enabled: ru, dailyLimit: 20 } },
});

const AS_DUAS_LEITURAS = { pm_auto_keyword_vocab_en: { deckName: DEN }, pm_auto_keyword_vocab_ru: { deckName: DRU } };
const idiomasLidos = fakes => fakes.anki.requisicoes.filter(r => r.caminho === '/anki/vocabulary').map(r => r.dados.lang);

async function oPopupComOAnkiFechadoNaoEspera(page, extensao, fakes) {
  fakes.anki.desligar();
  await page.goto('about:blank');
  await page.goto(extensao.url(POPUP));
  await expect(selo(page)).toBeVisible();
  await expect(espera(page)).toHaveCount(0);
}

test('o Anki abriu uma vez: o idioma ligado que ainda não teve legenda já tem leitura, e não espera mais o Anki', async ({ page, extensao, fakes }) => {
  await ligar(extensao, { en: true, ru: true });
  await page.goto(extensao.url(POPUP));
  await estadoFinal(extensao, AS_DUAS_LEITURAS);

  await oPopupComOAnkiFechadoNaoEspera(page, extensao, fakes);
});

test('ligar o idioma no popup com o Anki já aberto lê o Vocabulário dele na hora', async ({ page, extensao, fakes }) => {
  await ligar(extensao, { en: true, ru: false });
  await page.goto(extensao.url(POPUP));
  await estadoFinal(extensao, { pm_auto_keyword_vocab_en: { deckName: DEN }, pm_auto_keyword_vocab_ru: null });

  await page.locator('.popup-azulejo[data-idioma="ru"]').getByRole('switch').press('Space');
  await estadoFinal(extensao, AS_DUAS_LEITURAS);
  expect(idiomasLidos(fakes)).toEqual(['en', 'ru']);

  await oPopupComOAnkiFechadoNaoEspera(page, extensao, fakes);
});

test('o Anki abriu com o popup fechado: a legenda em inglês faz a leitura do russo ligado também', async ({ page, paginas, extensao, fakes }) => {
  await ligar(extensao, { en: true, ru: true });
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await page.locator('#legenda').evaluate(no => { no.textContent = 'The ferry left the harbour.'; });
  await tocarVideo(page);
  await estadoFinal(extensao, AS_DUAS_LEITURAS);
  expect(idiomasLidos(fakes)).toEqual(['en', 'ru']);

  await oPopupComOAnkiFechadoNaoEspera(page, extensao, fakes);
});

test('o Anki aberto não lê o Vocabulário do idioma desligado, nem relê o que já tem leitura', async ({ page, extensao, fakes }) => {
  await ligar(extensao, { en: false, ru: true });
  await page.goto(extensao.url(POPUP));
  await estadoFinal(extensao, { pm_auto_keyword_vocab_ru: { deckName: DRU } });
  await page.reload();
  await expect.poll(() => fakes.anki.requisicoes.filter(r => r.caminho === '/health').length).toBeGreaterThan(1);
  await expect(page.locator('.popup-azulejo')).toHaveCount(2);

  await estadoFinal(extensao, { pm_auto_keyword_vocab_en: null });
  expect(idiomasLidos(fakes)).toEqual(['ru']);
});
