'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const TETO = 1.5 * 1024 * 1024;

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const itemDoRelato = page => page.getByRole('button', { name: /Reportar bug/ });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });

const bytesDe = dataUrl => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64').length;

async function abrirOPainel(page, extensao, endereco = '#frases') {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(extensao.url(`painel.html${endereco}`));
  await expect(itemDoRelato(page)).toBeVisible();
}

async function relatar(page, fakes) {
  await itemDoRelato(page).click();
  await expect(caixinha(page)).toBeVisible();
  await enviar(page).click();
  await expect(caixinha(page)).toHaveCount(0);
  await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
  return fakes.relatos.relatosRecebidos()[0].corpo;
}

async function medirOTamanhoEACorMediaDaArea(page, imagem, area) {
  return page.evaluate(async ({ imagem, area }) => {
    const quadro = await createImageBitmap(await (await fetch(imagem)).blob());
    const escala = quadro.width / window.innerWidth;
    const tela = new OffscreenCanvas(quadro.width, quadro.height);
    const contexto = tela.getContext('2d');
    contexto.drawImage(quadro, 0, 0);
    const media = [0, 0, 0];
    if (area) {
      const { data } = contexto.getImageData(Math.round(area.x * escala), Math.round(area.y * escala), Math.round(area.width * escala), Math.round(area.height * escala));
      for (let i = 0; i < data.length; i += 4) for (let canal = 0; canal < 3; canal += 1) media[canal] += data[i + canal];
      for (let canal = 0; canal < 3; canal += 1) media[canal] /= data.length / 4;
    }
    return { largura: quadro.width, altura: quadro.height, media };
  }, { imagem, area });
}

const distancia = (a, b) => Math.hypot(...a.map((valor, i) => valor - b[i]));

test.describe('A captura da tela no relato do Painel', () => {
  test('o relato chega ao Worker com a captura na parte privada, tirada antes de a caixinha abrir', async ({ page, extensao, fakes }) => {
    await abrirOPainel(page, extensao, '#configuracoes');
    await itemDoRelato(page).click();
    await expect(caixinha(page)).toBeVisible();
    const dialogo = await caixinha(page).boundingBox();
    const comACaixinha = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    const semACaixinha = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;

    const corpo = await relatar(page, fakes);

    expect(corpo.privado.captura).toMatch(/^data:image\/jpeg;base64,\/9j\//);
    expect(bytesDe(corpo.privado.captura)).toBeLessThanOrEqual(TETO);
    expect(JSON.stringify(corpo.publico)).not.toMatch(/captura|base64/);
    const viewport = page.viewportSize();
    const captura = await medirOTamanhoEACorMediaDaArea(page, corpo.privado.captura, dialogo);
    expect(captura.largura / captura.altura).toBeCloseTo(viewport.width / viewport.height, 1);
    const { media: antes } = await medirOTamanhoEACorMediaDaArea(page, semACaixinha, dialogo);
    const { media: aberta } = await medirOTamanhoEACorMediaDaArea(page, comACaixinha, dialogo);
    expect(distancia(antes, aberta), 'a caixinha muda a cor da área onde ela aparece').toBeGreaterThan(10);
    expect(distancia(captura.media, antes), 'a captura mostra o Painel sem a caixinha').toBeLessThan(distancia(captura.media, aberta));
    expect(corpo.publico.trilha.map(({ codigo }) => codigo)).not.toContain('CAPTURAR_A_TELA');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('uma janela grande é reduzida até caber no teto', async ({ page, extensao, fakes }) => {
    await page.setViewportSize({ width: 3840, height: 2160 });
    await abrirOPainel(page, extensao);
    await page.evaluate(function cobrirAJanelaDeRuido() {
      const ruido = document.createElement('canvas');
      ruido.width = window.innerWidth;
      ruido.height = window.innerHeight;
      Object.assign(ruido.style, { position: 'fixed', inset: '0', zIndex: '1', pointerEvents: 'none' });
      const contexto = ruido.getContext('2d');
      const pixels = contexto.createImageData(ruido.width, ruido.height);
      for (let i = 0; i < pixels.data.length; i += 1) pixels.data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
      contexto.putImageData(pixels, 0, 0);
      document.body.append(ruido);
    });
    const naLarguraInteira = await page.evaluate(async () => {
      const tela = new OffscreenCanvas(window.innerWidth, window.innerHeight);
      tela.getContext('2d').drawImage(document.querySelector('body > canvas:last-child'), 0, 0);
      return (await tela.convertToBlob({ type: 'image/jpeg', quality: 0.5 })).size;
    });
    expect(naLarguraInteira, 'nem a qualidade mais baixa cabe na largura inteira').toBeGreaterThan(TETO);

    const corpo = await relatar(page, fakes);

    expect(bytesDe(corpo.privado.captura)).toBeLessThanOrEqual(TETO);
    const { largura } = await medirOTamanhoEACorMediaDaArea(page, corpo.privado.captura, null);
    expect(largura).toBeLessThan(3840);
    expect(largura).toBeGreaterThanOrEqual(320);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('a captura que falha não impede o relato: ele sai sem imagem e a trilha marca a falha', async ({ page, extensao, fakes }) => {
    await extensao.serviceWorker.evaluate(() => {
      chrome.tabs.captureVisibleTab = async () => { throw new Error('captura recusada no teste'); };
    });
    await abrirOPainel(page, extensao);

    const corpo = await relatar(page, fakes);

    expect(corpo.privado).not.toHaveProperty('captura');
    expect(corpo.publico.trilha).toContainEqual(expect.objectContaining({ tipo: 'acao', codigo: 'CAPTURAR_A_TELA', resultado: 'falhou' }));
    await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
