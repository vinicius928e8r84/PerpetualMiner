'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { pararOTempoDaAba } = require('../relogio-parado');

const SEM_LEGENDA = 'player-sem-legenda.html';
const POPUP = 'popup/popup.html';
const NOME_DO_CIRCULO = 'Sem suporte · Pedir este site';
const UM_MINUTO_E_POUCO = 63_000;
const MEIO_MINUTO = 30_000;

const botaoDeMinerar = page => page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
const circulo = page => page.getByRole('button', { name: NOME_DO_CIRCULO, exact: true });
const nomeDoCirculo = page => circulo(page).locator('.pm-sem-suporte__nome');
const aviso = page => page.locator('perpetualminer-overlay').getByRole('status');
const caixinha = page => page.getByRole('dialog', { name: 'Pedir este site' });
const descricao = page => caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

async function abrir(page, paginas, extensao, pagina = SEM_LEGENDA) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(paginas.url(pagina));
  await expect(botaoDeMinerar(page)).toBeVisible();
}

async function tocar(page) {
  const tocando = await page.evaluate(() => {
    const video = document.querySelector('video');
    if (!video.srcObject) {
      const tela = document.createElement('canvas');
      tela.getContext('2d').fillRect(0, 0, 1, 1);
      video.srcObject = tela.captureStream();
    }
    video.play().catch(() => {});
    return !video.paused;
  });
  expect(tocando).toBe(true);
}

async function tentarMinerarSemLegenda(page) {
  await page.keyboard.press('Alt+KeyS');
  await expect(aviso(page)).toContainText('Nenhuma legenda na tela');
  await expect(botaoDeMinerar(page)).toBeVisible();
  await expect(circulo(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(aviso(page)).toHaveText('');
}

async function ficouSemSuporte(page) {
  await expect(circulo(page)).toBeVisible();
  await expect(botaoDeMinerar(page)).toBeHidden();
}

function sobraDeAltura(el) {
  const { fontWeight, fontSize, fontFamily } = getComputedStyle(el);
  const tela = document.createElement('canvas').getContext('2d');
  tela.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const { fontBoundingBoxAscent, fontBoundingBoxDescent } = tela.measureText(el.textContent);
  return el.clientHeight - fontBoundingBoxAscent - fontBoundingBoxDescent;
}

async function oMouseMostraONomeInteiro(page) {
  await circulo(page).hover();
  await expect(nomeDoCirculo(page)).toBeVisible();
  await expect(nomeDoCirculo(page)).toHaveText(NOME_DO_CIRCULO);
  await expect.poll(() => nomeDoCirculo(page).evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
  expect(await nomeDoCirculo(page).evaluate(sobraDeAltura)).toBeGreaterThanOrEqual(0);
}

async function abrirOPopupAtrasDa(page, context, extensao) {
  const esperando = context.waitForEvent('page');
  await extensao.serviceWorker.evaluate(async ({ endereco, popup }) => {
    const [aba] = await chrome.tabs.query({ url: endereco });
    await chrome.tabs.create({ url: chrome.runtime.getURL(popup), active: false, windowId: aba.windowId });
  }, { endereco: page.url(), popup: POPUP });
  const popup = await esperando;
  await popup.setViewportSize({ width: 340, height: 600 });
  await popup.waitForLoadState();
  return popup;
}

const VOLTAR = { type: 'mouse', button: 3, code: null, altKey: true, ctrlKey: false, shiftKey: false };
const AVISOS_DO_POPUP = [
  { nome: 'no escuro, com Alt+S', guardado: {}, saida: 'selecione e aperte Alt+S.' },
  { nome: 'no claro, com Alt+S', guardado: { pm_tema: 'claro' }, saida: 'selecione e aperte Alt+S.' },
  { nome: 'com o atalho que a pessoa gravou', guardado: { pm_atalho_legenda: VOLTAR }, saida: 'selecione e aperte Alt+Botão voltar.' },
  { nome: 'sem atalho de Minerar', guardado: { pm_atalho_legenda: null }, saida: 'selecione e use o botão direito.' },
];

function medidasDoAviso(aviso) {
  const [texto, botao] = [aviso.querySelector('p'), aviso.querySelector('button')];
  const { paddingLeft, paddingRight } = getComputedStyle(aviso);
  return {
    larguraQueSobra: aviso.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - texto.getBoundingClientRect().width,
    linhas: Math.round(texto.getBoundingClientRect().height / parseFloat(getComputedStyle(texto).lineHeight)),
    botaoAbaixoDoTexto: botao.getBoundingClientRect().top - texto.getBoundingClientRect().bottom,
  };
}

test.describe('O aviso do popup num site sem suporte', () => {
  for (const { nome, guardado, saida } of AVISOS_DO_POPUP) {
    test(`${nome}: o texto na largura toda, em até 4 linhas, e o botão embaixo`, async ({ page, context, paginas, extensao }) => {
      await abrir(page, paginas, extensao);
      await tentarMinerarSemLegenda(page);
      await ficouSemSuporte(page);
      await extensao.gravarStorage(guardado);
      const popup = await abrirOPopupAtrasDa(page, context, extensao);
      const avisoDoPopup = popup.getByRole('status').filter({ hasText: 'Este site ainda não tem suporte.' });
      await expect(avisoDoPopup).toContainText(saida);
      await popup.evaluate(() => document.fonts.ready);

      const { larguraQueSobra, linhas, botaoAbaixoDoTexto } = await avisoDoPopup.evaluate(medidasDoAviso);
      expect(larguraQueSobra).toBeLessThan(1);
      expect(linhas).toBeLessThanOrEqual(4);
      expect(botaoAbaixoDoTexto).toBeGreaterThan(0);
      expect(await extensao.frases()).toEqual([]);
    });
  }
});

test.describe('Site sem suporte', () => {
  test('uma tentativa de minerar sem legenda troca o botão pelo círculo com o ponto âmbar, com o nome no mouse; o Alt+S segue dizendo MIN-04', async ({ page, paginas, extensao }) => {
    await abrir(page, paginas, extensao);
    await expect(circulo(page)).toHaveCount(0);

    await tentarMinerarSemLegenda(page);
    await ficouSemSuporte(page);
    await expect(nomeDoCirculo(page)).toBeHidden();
    await oMouseMostraONomeInteiro(page);
    const ponto = await circulo(page).evaluate(el => getComputedStyle(el, '::after').backgroundColor);
    expect(ponto).not.toBe('rgba(0, 0, 0, 0)');

    await page.mouse.move(0, 0);
    await tentarMinerarSemLegenda(page);
    await ficouSemSuporte(page);
    await estadoFinal(extensao, { frases: null });
  });

  test('sem tentativa, 60 s de vídeo tocando sem legenda (tempo parado) também trocam o botão pelo círculo; o vídeo parado não conta', async ({ page, paginas, extensao }) => {
    await abrir(page, paginas, extensao);
    const tempo = await pararOTempoDaAba(page);

    await tempo.avancar(2 * UM_MINUTO_E_POUCO);
    await expect(botaoDeMinerar(page)).toBeVisible();

    await tocar(page);
    await tempo.avancar(MEIO_MINUTO);
    await expect(botaoDeMinerar(page)).toBeVisible();
    await expect(circulo(page)).toHaveCount(0);

    await tempo.avancar(UM_MINUTO_E_POUCO - MEIO_MINUTO);
    await ficouSemSuporte(page);
    await estadoFinal(extensao, { frases: null });
  });

  for (const pagina of ['player.html', 'player-faixa-nativa.html']) {
    test(`em ${pagina}, que minera hoje, o botão de minerar nunca some`, async ({ page, paginas, extensao }) => {
      await abrir(page, paginas, extensao, pagina);
      await tocar(page);
      const tempo = await pararOTempoDaAba(page);
      await tempo.avancar(2 * UM_MINUTO_E_POUCO);
      await expect(botaoDeMinerar(page)).toBeVisible();
      await expect(circulo(page)).toHaveCount(0);
      await estadoFinal(extensao, { frases: null });
    });
  }

  test('numa página web com <track> ligada, o botão fica também entre duas falas, sem fala na tela', async ({ page, paginas, extensao }) => {
    await abrir(page, paginas, extensao, 'player-faixa-nativa.html');
    await expect.poll(() => page.evaluate(() => document.querySelector('video').textTracks[0].cues?.length ?? 0)).toBeGreaterThan(0);
    await page.evaluate(() => {
      const faixa = document.querySelector('video').textTracks[0];
      for (const fala of [...faixa.cues]) faixa.removeCue(fala);
    });
    const tempo = await pararOTempoDaAba(page);
    await tempo.avancar(2 * UM_MINUTO_E_POUCO);
    await expect(botaoDeMinerar(page)).toBeVisible();
    await expect(circulo(page)).toHaveCount(0);
    await estadoFinal(extensao, { frases: null });
  });

  test('uma legenda que aparece depois volta o botão normal, e ele fica', async ({ page, paginas, extensao }) => {
    await abrir(page, paginas, extensao);
    await tentarMinerarSemLegenda(page);
    await ficouSemSuporte(page);

    await page.evaluate(() => {
      const legenda = document.createElement('div');
      legenda.style.cssText = 'position:absolute;left:0;right:0;bottom:36px;text-align:center;color:#fff;font-size:22px';
      legenda.textContent = 'The quiet harbor woke before the gulls did.';
      document.querySelector('.player').append(legenda);
    });
    const tempo = await pararOTempoDaAba(page);
    await tempo.avancar(3_500);
    await expect(botaoDeMinerar(page)).toBeVisible();
    await expect(circulo(page)).toHaveCount(0);

    await page.evaluate(() => document.querySelector('.player > div').remove());
    await tocar(page);
    await tempo.avancar(2 * UM_MINUTO_E_POUCO);
    await expect(botaoDeMinerar(page)).toBeVisible();
    await estadoFinal(extensao, { frases: null });
  });

  test('o clique no círculo abre "Pedir este site" com "Site sem suporte" na descrição; o relato diz site-sem-suporte e leitor nenhum, o endereço só no privado', async ({ page, paginas, extensao, fakes }) => {
    await abrir(page, paginas, extensao);
    await tentarMinerarSemLegenda(page);
    await circulo(page).click();

    await expect(caixinha(page)).toBeVisible();
    await expect(descricao(page)).toHaveValue(/^Site sem suporte/);
    await descricao(page).press('End');
    await descricao(page).pressSequentially('O player é de um curso.');
    await enviar(page).click();
    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);

    const { corpo } = relatosRecebidos(fakes)[0];
    expect(corpo.descricao).toBe('Site sem suporte. O player é de um curso.');
    expect(corpo.publico).toEqual(expect.objectContaining({ tela: 'overlay', por: 'site-sem-suporte' }));
    expect(corpo.publico.video).toEqual(expect.objectContaining({
      leitor: 'nenhum', haVideo: true, tentado: { tabela: false, haviaTrack: false, candidatosVisuais: 0 },
    }));
    expect(corpo.privado.endereco).toBe(paginas.url(SEM_LEGENDA));
    expect(corpo.privado.captura).toMatch(/^data:image\/jpeg;base64,/);
    expect(JSON.stringify(corpo.publico)).not.toContain(SEM_LEGENDA);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o popup aberto nessa aba começa pelo aviso com um botão só, sem o Reportar do cabeçalho, e o relato sai como site-sem-suporte', async ({ page, context, paginas, extensao, fakes }) => {
    await abrir(page, paginas, extensao);
    await tentarMinerarSemLegenda(page);
    await ficouSemSuporte(page);

    const popup = await abrirOPopupAtrasDa(page, context, extensao);
    const avisoDoPopup = popup.getByRole('status').filter({ hasText: 'Este site ainda não tem suporte.' });
    await expect(avisoDoPopup).toBeVisible();
    await expect(avisoDoPopup).toContainText('Se o vídeo tem legenda, ligue-a. Para minerar um texto da página, selecione e aperte Alt+S.');
    await expect(avisoDoPopup.getByRole('button')).toHaveCount(1);
    await expect(popup.getByRole('banner').getByRole('button', { name: 'Reportar' })).toBeHidden();
    const [doAviso, doCorpo] = [await avisoDoPopup.boundingBox(), await popup.locator('.popup-corpo').boundingBox()];
    expect(doAviso.y - doCorpo.y).toBeLessThan(24);

    await avisoDoPopup.getByRole('button', { name: 'Pedir este site' }).click();
    await expect(descricao(popup)).toHaveValue(/^Site sem suporte/);
    await enviar(popup).click();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const { corpo } = relatosRecebidos(fakes)[0];
    expect(corpo.publico).toEqual(expect.objectContaining({ tela: 'popup', por: 'site-sem-suporte' }));
    expect(corpo.publico.video).toEqual(expect.objectContaining({ leitor: 'nenhum', tentado: { tabela: false, haviaTrack: false, candidatosVisuais: 0 } }));
    expect(corpo.privado.endereco).toBe(paginas.url(SEM_LEGENDA));
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o popup numa aba que minera não tem o aviso e mantém o Reportar do cabeçalho', async ({ page, context, paginas, extensao }) => {
    await abrir(page, paginas, extensao, 'player.html');
    await page.keyboard.press('Alt+KeyS');
    await expect(aviso(page)).toContainText('Frase minerada');

    const popup = await abrirOPopupAtrasDa(page, context, extensao);
    await expect(popup.getByRole('banner').getByRole('button', { name: 'Reportar' })).toBeVisible();
    await expect(popup.getByText('Este site ainda não tem suporte.')).toHaveCount(0);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
