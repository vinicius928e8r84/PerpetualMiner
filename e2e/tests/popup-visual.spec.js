'use strict';

const { test, expect } = require('../fixtures');
const DEN = 'PerpetualMiner::Inglês';
const { leituraDoVocabulario: leitura } = require('../leitura-do-vocabulario');

const AGUARDA_O_DONO = 'a referência visual espera a aprovação do dono';

const AGORA = new Date('2026-09-18T12:00:00');

const FRASES = [
  { id: 7, texto: 'I’m not saying it’s your fault, I’m saying it’s your responsibility.', data: '18/09/2026', streaming: 'netflix', idioma: 'Inglês', keywords: ['responsibility@9'], contexto: { fonte: 'netflix', titulo: 'The Bear', detalhe: 'T2 · E7' } },
  { id: 6, texto: 'Мы с тобой одной крови — ты и я.', data: '18/09/2026', streaming: 'livro', idioma: 'Russo', keywords: ['крови@4'], contexto: { fonte: 'livro', titulo: 'Маугли', detalhe: 'cap. 3' } },
  { id: 5, texto: 'Не всё то золото, что блестит.', data: '18/09/2026', streaming: 'youtube', idioma: 'Russo', keywords: ['золото@2'], autoKeyword: true, contexto: { fonte: 'youtube', titulo: 'Редакция', detalhe: '' } },
  { id: 4, texto: 'The devil is in the details.', data: '18/09/2026', streaming: 'web', idioma: 'Inglês', keywords: ['details@5'], contexto: { fonte: 'web', titulo: 'The Atlantic', detalhe: '' } },
  { id: 3, texto: 'We were on a break!', data: '17/09/2026', streaming: 'netflix', idioma: 'Inglês', keywords: ['break@4'], contexto: { fonte: 'netflix', titulo: 'Friends', detalhe: 'T3 · E15' } },
  { id: 2, texto: 'Let’s call it a day.', data: '17/09/2026', streaming: 'youtube', idioma: 'Inglês', contexto: { fonte: 'youtube', titulo: 'Veritasium', detalhe: '' } },
];

const hoje = new Date();
const DIA = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
const mineracao = ({ en, ru }) => ({
  pm_auto_miner_settings: { en: { enabled: en[0], dailyLimit: en[1] }, ru: { enabled: ru[0], dailyLimit: ru[1] } },
  pm_auto_miner_daily: { date: DIA, en: { count: en[2] }, ru: { count: ru[2] } },
});
const DIA_NORMAL = mineracao({ en: [true, 20, 12], ru: [false, 15, 0] });

async function abrirPopup(page, extensao, { tema = 'escuro' } = {}) {
  await page.clock.setFixedTime(AGORA);
  await page.setViewportSize({ width: 340, height: 600 });
  if (tema !== 'escuro') await extensao.gravarStorage({ pm_tema: tema });
  await page.goto(extensao.url('popup/popup.html'));
  await page.evaluate(() => document.fonts.ready);
}

const campo = page => page.getByRole('textbox', { name: 'Cole ou escreva uma frase' });

test('dia normal: inglês ligado, russo desligado, as 5 últimas', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
  await abrirPopup(page, extensao);
  await expect(page.locator('#ultimas li')).toHaveCount(5);
  await expect(page).toHaveScreenshot('popup-dia-normal.png');
});

test('dia normal no tema claro', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
  await abrirPopup(page, extensao, { tema: 'claro' });
  await expect(page.locator('#ultimas li')).toHaveCount(5);
  await expect(page).toHaveScreenshot('popup-claro.png');
});

test('primeiro uso: vazio que ensina o atalho', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await abrirPopup(page, extensao);
  await expect(page.locator('#ultimas kbd')).toHaveText(['Alt', 'S']);
  await expect(page).toHaveScreenshot('popup-primeiro-uso.png');
});

test('primeiro uso sem atalho gravado', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ pm_atalho_legenda: null });
  await abrirPopup(page, extensao);
  await expect(page.locator('#ultimas')).toContainText('Defina um atalho para minerar legendas de vídeo.');
  await expect(page.getByRole('contentinfo').locator('kbd')).toHaveText('Sem atalho');
  await expect(page).toHaveScreenshot('popup-sem-atalho.png');
});

test('limite de hoje atingido', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ frases: FRASES, ...mineracao({ en: [true, 20, 20], ru: [true, 15, 4] }) });
  await abrirPopup(page, extensao);
  await expect(page.locator('.popup-azulejo__no-limite')).toHaveText('Limite de hoje atingido');
  await expect(page).toHaveScreenshot('popup-limite.png');
});

test('Conexão com o Anki desligada, com a leitura de ontem: o azulejo segue contando e o selo diz a idade', async ({ page, extensao, fakes }) => {
  test.fixme(true, AGUARDA_O_DONO);
  fakes.anki.desligar();
  await extensao.gravarStorage({
    frases: FRASES,
    ...DIA_NORMAL,
    pm_anki_ja_conectou: true,
    pm_auto_keyword_vocab_en: leitura(DEN, new Date('2026-09-17T14:02:00').getTime()),
  });
  await abrirPopup(page, extensao);
  await expect(page.getByText('Vocabulário de ontem, 14:02')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Abrir o Anki' })).toBeVisible();
  await expect(page).toHaveScreenshot('popup-vocabulario-de-ontem.png');
});

test('Conexão com o Anki desligada, sem nenhuma leitura: o azulejo ligado espera o Anki', async ({ page, extensao, fakes }) => {
  test.fixme(true, AGUARDA_O_DONO);
  fakes.anki.desligar();
  await extensao.gravarStorage({ frases: FRASES, pm_anki_ja_conectou: true, ...mineracao({ en: [true, 20, 0], ru: [false, 15, 0] }) });
  await abrirPopup(page, extensao);
  const espera = page.locator('.popup-azulejo__espera:visible');
  await expect(espera).toContainText('— esperando o Anki');
  await expect(espera).toContainText('Começa depois que o Anki abrir uma vez.');
  await expect(page.getByRole('button', { name: 'Abrir o Anki' })).toBeVisible();
  await expect(page).toHaveScreenshot('popup-esperando-o-anki.png');
});

test('mineração rápida que falhou', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
  await abrirPopup(page, extensao);
  await expect(page.locator('#ultimas li')).toHaveCount(5);
  await extensao.serviceWorker.evaluate(() => {
    chrome.storage.local.set = () => { throw new Error('QUOTA_BYTES quota exceeded'); };
  });
  await campo(page).fill('Break a leg');
  await campo(page).press('Enter');
  await expect(page.getByRole('alert')).toContainText('Não deu para minerar a frase.');
  await campo(page).blur();
  await expect(page).toHaveScreenshot('popup-falha.png');
});

test('carregando: esqueleto', async ({ page, extensao }) => {
  test.fixme(true, AGUARDA_O_DONO);
  await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
  await page.addInitScript(() => {
    const ler = chrome.storage.local.get.bind(chrome.storage.local);
    chrome.storage.local.get = (chaves, callback) => {
      if ('frases' in Object(chaves)) return undefined;
      return ler(chaves, callback);
    };
  });
  await abrirPopup(page, extensao);
  await expect(page.locator('#ultimas .veio-esqueleto').first()).toBeVisible();
  await expect(page).toHaveScreenshot('popup-carregando.png', { animations: 'disabled' });
});

test.describe('configuração pela metade (ONB-14)', () => {
  test.use({ lembreteDaConfiguracao: true });

  test('o cartão com o anel, acima de Abrir painel', async ({ page, extensao }) => {
    test.fixme(true, AGUARDA_O_DONO);
    await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
    await abrirPopup(page, extensao);
    await expect(page.getByRole('button', { name: /Configuração pela metade · 4 de 9/ })).toBeVisible();
    await expect(page.locator('#ultimas li')).toHaveCount(5);
    await expect(page).toHaveScreenshot('popup-configuracao-pela-metade.png');
  });

  test('o cartão no tema claro', async ({ page, extensao }) => {
    test.fixme(true, AGUARDA_O_DONO);
    await extensao.gravarStorage({ frases: FRASES, ...DIA_NORMAL });
    await abrirPopup(page, extensao, { tema: 'claro' });
    await expect(page.getByRole('button', { name: /Configuração pela metade · 4 de 9/ })).toBeVisible();
    await expect(page.locator('#ultimas li')).toHaveCount(5);
    await expect(page).toHaveScreenshot('popup-configuracao-pela-metade-claro.png');
  });
});
