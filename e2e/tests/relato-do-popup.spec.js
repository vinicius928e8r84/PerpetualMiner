'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { leituraDoVocabulario } = require('../leitura-do-vocabulario');
const { quebrarALeituraDoServiceWorker, controlesSemNome } = require('../apoio-da-leitura-do-popup');
const { aparenciaDoFocoDoPopup, aparenciaDosControlesDoPopupSemFoco } = require('../apoio-do-foco');
const { pararOsRelogiosDaTelaEDoServiceWorker, AVISO_DO_LIMITE } = require('../apoio-do-limite');

const POPUP = 'popup/popup.html';
const CHAVE = 'pm_relatos_guardados';
const FILA_VAZIA = { relatos: [], esperarAte: null };

const reportar = page => page.getByRole('banner').getByRole('button', { name: 'Reportar' });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const selo = page => reportar(page).locator('.relato-selo');
const linhaDosGuardados = page => page.locator('#relatos-guardados');
const tentarAgora = page => linhaDosGuardados(page).getByRole('button', { name: 'Tentar agora' });
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

function diaDeHoje() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
}

const mineracao = ({ en, ru }) => ({
  pm_auto_miner_settings: { en: { enabled: en[0], dailyLimit: en[1] }, ru: { enabled: ru[0], dailyLimit: ru[1] } },
  pm_auto_miner_daily: { date: diaDeHoje(), en: { count: en[2] }, ru: { count: ru[2] } },
});

async function abrirOPopup(page, extensao, guardado = {}) {
  await page.setViewportSize({ width: 340, height: 600 });
  await extensao.gravarStorage({ pm_relato_consentido: true, ...guardado });
  await page.goto(extensao.url(POPUP));
  await expect(reportar(page)).toBeVisible();
}

async function relatarDoPopup(page, fakes, descricao = '') {
  await reportar(page).click();
  if (descricao) await caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' }).fill(descricao);
  await enviar(page).click();
  await expect(caixinha(page)).toHaveCount(0);
  await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
  return relatosRecebidos(fakes)[0].corpo;
}

const guardar = (...descricoes) => ({
  [CHAVE]: { relatos: descricoes.map((descricao, i) => ({ id: `guardado-${i}`, corpo: { formato: 1, descricao } })), esperarAte: null },
});

test.describe('Reportar no popup', () => {
  test('Reportar fica no cabeçalho, à direita, e abre a caixinha dentro do popup; o relato vazio chega ao Worker com a tela popup', async ({ page, extensao, fakes }) => {
    await page.setViewportSize({ width: 340, height: 600 });
    await page.goto(extensao.url(POPUP));

    const cabecalho = await page.getByRole('banner').boundingBox();
    const botao = await reportar(page).boundingBox();
    expect(botao.x + botao.width).toBeGreaterThan(cabecalho.x + cabecalho.width - 20);
    await expect(selo(page)).toBeHidden();
    await expect(linhaDosGuardados(page)).toBeHidden();

    await reportar(page).click();
    await expect(caixinha(page)).toBeVisible();
    await expect(caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' })).toBeFocused();
    await expect(caixinha(page)).toContainText('O relato leva uma captura da tela e dados técnicos, que só o dono vê.');
    await expect(enviar(page)).toBeDisabled();
    const dialogo = await caixinha(page).boundingBox();
    expect(dialogo.x).toBeGreaterThanOrEqual(0);
    expect(dialogo.x + dialogo.width).toBeLessThanOrEqual(340);
    expect(dialogo.y + dialogo.height).toBeLessThanOrEqual(600);

    await caixinha(page).getByRole('button', { name: 'Entendi' }).click();
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ caminho, corpo }] = relatosRecebidos(fakes);
    expect(caminho).toBe('/relatos');
    expect(corpo.descricao).toBe('');
    expect(corpo.publico).toMatchObject({ tela: 'popup', por: 'lugar-fixo', janela: { largura: 340, altura: 600 } });
    expect(corpo.privado).not.toHaveProperty('captura');
    expect(Object.keys(corpo.privado)).toEqual(['mensagensDosErros']);
    const { pm_instalacao: instalacao } = await extensao.lerStorage(['pm_instalacao']);
    expect(corpo.instalacao).toBe(instalacao);
    await estadoFinal(extensao, { pm_relato_consentido: true, [CHAVE]: FILA_VAZIA });
  });

  test('o relato do popup leva o estado dos quadros da Mineração automática', async ({ page, extensao, fakes }) => {
    await abrirOPopup(page, extensao, mineracao({ en: [true, 20, 20], ru: [false, 15, 0] }));
    await expect(page.locator('.popup-azulejo')).toHaveCount(2);

    const corpo = await relatarDoPopup(page, fakes, 'o limite não deixa mudar');

    expect(corpo.publico.popup).toEqual({ quadrosDaMineracao: { en: 'no_limite', ru: 'desligada' }, aviso: null });
    expect(corpo.descricao).toBe('o limite não deixa mudar');
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('com a mineração automática sem carregar (POP-16), o relato leva os quadros que falharam e o aviso', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage(mineracao({ en: [true, 20, 3], ru: [false, 15, 0] }));
    await quebrarALeituraDoServiceWorker(extensao, 'pm_auto_miner_settings', 'IO error: disco ilegível');
    await abrirOPopup(page, extensao);
    await expect(page.locator('#azulejos').getByRole('alert')).toBeVisible();

    const corpo = await relatarDoPopup(page, fakes);

    expect(corpo.publico.popup).toEqual({ quadrosDaMineracao: { en: 'falhou', ru: 'falhou' }, aviso: 'POP-16' });
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('com o Anki fechado e o selo do vocabulário (POP-17), o relato leva o aviso e o quadro que espera o Anki', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await abrirOPopup(page, extensao, {
      ...mineracao({ en: [true, 20, 2], ru: [true, 15, 0] }),
      pm_anki_ja_conectou: true,
      pm_auto_keyword_vocab_en: leituraDoVocabulario('PerpetualMiner::Inglês', Date.now() - 60_000),
    });
    await expect(page.getByText(/^Vocabulário de hoje/)).toBeVisible();
    await expect(page.locator('.popup-azulejo[data-idioma="ru"]').getByText('— esperando o Anki')).toBeVisible();

    const corpo = await relatarDoPopup(page, fakes);

    expect(corpo.publico.popup).toEqual({ quadrosDaMineracao: { en: 'ligada', ru: 'esperando_o_anki' }, aviso: 'POP-17' });
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('com relatos guardados, o selo mostra o número e "Tentar agora" manda a fila; selo e linha somem', async ({ page, extensao, fakes }) => {
    await abrirOPopup(page, extensao, guardar('primeiro guardado', 'segundo guardado'));

    await expect(selo(page)).toHaveText('2');
    await expect(linhaDosGuardados(page)).toHaveText(/^2 relatos guardados/);
    await expect(tentarAgora(page)).toBeVisible();
    await expect(reportar(page)).toHaveAccessibleDescription('2 relatos guardados');
    const corpo = await page.evaluate(() => ({ largura: document.documentElement.scrollWidth, altura: document.documentElement.scrollHeight }));
    expect(corpo.largura).toBeLessThanOrEqual(340);
    expect(corpo.altura).toBeLessThanOrEqual(600);

    await tentarAgora(page).click();

    await expect(selo(page)).toBeHidden();
    await expect(linhaDosGuardados(page)).toBeHidden();
    expect(relatosRecebidos(fakes).map(({ corpo: enviado }) => enviado.descricao)).toEqual(['primeiro guardado', 'segundo guardado']);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('o Reportar é a primeira parada do Tab, antes de Abrir painel, com o foco visível e nome para o leitor de tela', async ({ page, extensao }) => {
    await abrirOPopup(page, extensao, guardar('um guardado'));
    await expect(selo(page)).toHaveText('1');
    expect(await controlesSemNome(page)).toEqual([]);

    await page.getByRole('button', { name: 'Abrir painel' }).focus();
    await page.keyboard.press('Shift+Tab');
    const tentar = await aparenciaDoFocoDoPopup(page);
    await page.keyboard.press('Shift+Tab');
    const parada = await aparenciaDoFocoDoPopup(page);
    await expect(reportar(page)).toBeFocused();
    expect(tentar.nome).toBe('Tentar agora');
    const [semFoco] = await aparenciaDosControlesDoPopupSemFoco(page, [parada.nome]);
    expect(parada.visual).not.toBe(semFoco);
    await estadoFinal(extensao, { [CHAVE]: { relatos: [{ id: 'guardado-0' }] } });
  });

  test('sem rede o relato do popup fica guardado: aviso, selo 1 e "1 relato guardado"', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirOPopup(page, extensao);

    await relatarDoPopup(page, fakes, 'sem internet no popup');

    await expect(page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' })).toBeVisible();
    await expect(selo(page)).toHaveText('1');
    await expect(linhaDosGuardados(page)).toHaveText(/^1 relato guardado/);
    await expect(tentarAgora(page)).toBeVisible();
    await expect.poll(async () => ((await extensao.lerStorage([CHAVE]))[CHAVE]?.relatos ?? []).map(({ corpo }) => corpo.descricao)).toEqual(['sem internet no popup']);
    await estadoFinal(extensao, { [CHAVE]: { esperarAte: null } });
  });

  test('no limite do Worker o aviso do popup diz o limite e a hora, não que falta internet', async ({ page, extensao, fakes, relogioParado }) => {
    fakes.relatos.responder('limite');
    await pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao });
    await abrirOPopup(page, extensao);

    await relatarDoPopup(page, fakes, 'no limite, pelo popup');

    await expect(page.locator('.veio-toast', { hasText: AVISO_DO_LIMITE.hoje })).toBeVisible();
    await expect(page.locator('.veio-toast', { hasText: 'internet' })).toHaveCount(0);
    await expect(selo(page)).toHaveText('1');
    await estadoFinal(extensao, { [CHAVE]: { relatos: [{ corpo: { descricao: 'no limite, pelo popup' } }], esperarAte: expect.any(Number) } });
  });
});
