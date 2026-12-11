'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { capturaQueDemora } = require('../captura-que-demora');
const { TETO_DA_CAPTURA_EM_BYTES, bytesDaCaptura, diferencaMediaNoRetanguloDaCaixinha } = require('../diferenca-da-captura');

const FRASE_ERRADA = 'Frase errada? Reportar';
const PAUSA_PARA_NAO_PASSAR_DE_DUAS_CAPTURAS_POR_SEGUNDO_EM_MS = 1100;

const botaoDeMinerar = page => page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
const aviso = page => page.getByRole('status');
const circulo = page => page.locator('perpetualminer-overlay .pm-fixo');
const reportarDoAviso = page => aviso(page).getByRole('button', { name: 'Reportar', exact: true });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

async function abrirPlayer(page, paginas, extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(paginas.url('player.html'));
  await expect(botaoDeMinerar(page)).toBeVisible();
}

async function tocar(page) {
  await page.evaluate(async () => {
    const tela = document.createElement('canvas');
    tela.getContext('2d').fillRect(0, 0, 1, 1);
    const video = document.querySelector('video');
    video.srcObject = tela.captureStream();
    await video.play();
  });
}

const videoTocando = page => page.evaluate(() => !document.querySelector('video').paused);

const gavetaDaCaptura = extensao => extensao.serviceWorker.evaluate(async () => Object.keys(await chrome.storage.session.get(null)).filter(chave => chave.startsWith('pm_captura_da_aba_')));

const CAPTURA_EM_JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

test.describe('A captura da tela no relato do vídeo', () => {
  test('o relato do círculo leva a captura da tela na parte privada, abaixo do teto e sem a caixinha na imagem', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    await botaoDeMinerar(page).hover();
    await page.mouse.move(2, 2);
    const semACaixinha = await page.screenshot({ animations: 'disabled' });
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    const caixa = await caixinha(page).boundingBox();
    const comACaixinha = await page.screenshot({ animations: 'disabled' });
    await enviar(page).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    const { captura } = corpo.privado;
    expect(captura).toMatch(CAPTURA_EM_JPEG);
    expect(bytesDaCaptura(captura)).toBeLessThanOrEqual(TETO_DA_CAPTURA_EM_BYTES);
    expect(JSON.stringify(corpo.publico)).not.toContain('base64');
    expect(await gavetaDaCaptura(extensao), 'o relato retirou a captura da gaveta do service worker').toEqual([]);

    const longeDaTela = await diferencaMediaNoRetanguloDaCaixinha(page, captura, comACaixinha, caixa);
    const pertoDaTela = await diferencaMediaNoRetanguloDaCaixinha(page, captura, semACaixinha, caixa);
    expect(pertoDaTela, 'a captura é a tela de antes de a caixinha abrir').toBeLessThan(5);
    expect(longeDaTela, 'a medida enxerga a caixinha quando ela está na imagem').toBeGreaterThan(pertoDaTela + 5);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o "Frase errada?", o Reportar do aviso e o Alt+R também levam a captura', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);

    await page.keyboard.press('Alt+KeyS');
    await expect(circulo(page)).toContainText(FRASE_ERRADA);
    await circulo(page).click();
    await enviar(page).click();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);

    await page.locator('#legenda').evaluate(no => no.remove());
    await page.keyboard.press('Alt+KeyS');
    await reportarDoAviso(page).click();
    await enviar(page).click();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(2);

    await page.waitForTimeout(PAUSA_PARA_NAO_PASSAR_DE_DUAS_CAPTURAS_POR_SEGUNDO_EM_MS);
    await page.keyboard.press('Alt+KeyR');
    await enviar(page).click();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(3);

    const enviados = relatosRecebidos(fakes).map(({ corpo }) => corpo);
    expect(enviados.map(corpo => corpo.publico.por)).toEqual(['frase-errada', 'aviso-de-erro', 'atalho']);
    for (const corpo of enviados) {
      expect(corpo.privado.captura).toMatch(CAPTURA_EM_JPEG);
      expect(bytesDaCaptura(corpo.privado.captura)).toBeLessThanOrEqual(TETO_DA_CAPTURA_EM_BYTES);
    }
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('com o player dentro de um iframe de outra origem, o relato leva a captura da aba inteira', async ({ page, paginas, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(paginas.url(`player-em-iframe.html?player=${encodeURIComponent(paginas.urlCruzada('player.html'))}`));
    const player = page.frameLocator('#player');
    await expect(player.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true })).toBeVisible();
    await player.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true }).hover();
    await player.locator('perpetualminer-overlay .pm-fixo').click();
    await player.getByRole('dialog', { name: 'Reportar um problema' }).getByRole('button', { name: 'Enviar', exact: true }).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    expect(relatosRecebidos(fakes)[0].corpo.privado.captura).toMatch(CAPTURA_EM_JPEG);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('se a captura falha, o relato sai sem a imagem, a trilha marca a falha e a caixinha abre do mesmo jeito', async ({ page, paginas, extensao, fakes }) => {
    await extensao.serviceWorker.evaluate(() => {
      chrome.tabs.captureVisibleTab = () => Promise.reject(new Error('Either the \'<all_urls>\' or \'activeTab\' permission is required.'));
    });
    await abrirPlayer(page, paginas, extensao);
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    expect(corpo.privado).not.toHaveProperty('captura');
    await expect(aviso(page)).toContainText('Relato enviado');
    expect(corpo.publico.trilha, 'a trilha do relato, enviado logo ao abrir a caixinha, já leva a captura que falhou').toContainEqual(expect.objectContaining({ codigo: 'CAPTURAR_TELA', resultado: 'falhou' }));
  });

  test('um clique no círculo e dois Alt+R enquanto a captura demora abrem uma caixinha só, e o vídeo que tocava volta ao fechar', async ({ page, paginas, extensao, fakes }) => {
    const capturasPedidas = await capturaQueDemora(extensao);
    await abrirPlayer(page, paginas, extensao);
    await tocar(page);
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await page.keyboard.press('Alt+KeyR');
    await page.keyboard.press('Alt+KeyR');

    await expect(caixinha(page)).toBeVisible();
    await expect(caixinha(page)).toHaveCount(1);
    expect(await capturasPedidas(), 'só o primeiro pedido captura a tela').toBe(1);
    expect(await videoTocando(page)).toBe(false);
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => videoTocando(page)).toBe(true);
    expect(relatosRecebidos(fakes)).toEqual([]);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
