'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const TETO = 1.5 * 1024 * 1024;

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const itemDoRelato = page => page.getByRole('button', { name: /Reportar bug/ });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });

const bytesDoJpeg = dataUrl => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const bytesDe = dataUrl => bytesDoJpeg(dataUrl).length;
const MARCADORES_DE_QUADRO = new Set([0xc0, 0xc1, 0xc2]);

function larguraDoJpeg(dataUrl) {
  const jpeg = bytesDoJpeg(dataUrl);
  for (let i = 2; i + 9 < jpeg.length; i += 2 + jpeg.readUInt16BE(i + 2)) {
    if (MARCADORES_DE_QUADRO.has(jpeg[i + 1])) return jpeg.readUInt16BE(i + 7);
  }
  return null;
}

async function abrirOPainel(page, extensao, endereco = '#frases') {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(extensao.url(`painel.html${endereco}`));
  await expect(itemDoRelato(page)).toBeVisible();
}

async function relatar(page, fakes) {
  await itemDoRelato(page).click();
  return enviarOQueAbriu(page, fakes);
}

async function enviarOQueAbriu(page, fakes) {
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
    const { data } = contexto.getImageData(Math.round(area.x * escala), Math.round(area.y * escala), Math.round(area.width * escala), Math.round(area.height * escala));
    for (let i = 0; i < data.length; i += 4) for (let canal = 0; canal < 3; canal += 1) media[canal] += data[i + canal];
    for (let canal = 0; canal < 3; canal += 1) media[canal] /= data.length / 4;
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
    expect(larguraDoJpeg(corpo.privado.captura)).toBe(captura.largura);
    const { media: antes } = await medirOTamanhoEACorMediaDaArea(page, semACaixinha, dialogo);
    const { media: aberta } = await medirOTamanhoEACorMediaDaArea(page, comACaixinha, dialogo);
    expect(distancia(antes, aberta), 'a caixinha muda a cor da área onde ela aparece').toBeGreaterThan(10);
    expect(distancia(captura.media, antes), 'a captura mostra o Painel sem a caixinha').toBeLessThan(distancia(captura.media, aberta));
    expect(corpo.publico.trilha.map(({ codigo }) => codigo)).not.toContain('CAPTURAR_A_TELA');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('uma janela grande é reduzida até caber no teto', async ({ page, extensao, fakes }) => {
    await page.setViewportSize({ width: 2880, height: 1620 });
    await abrirOPainel(page, extensao);
    await page.evaluate(function cobrirAJanelaDeRuido() {
      const ruido = document.createElement('canvas');
      ruido.width = window.innerWidth;
      ruido.height = window.innerHeight;
      Object.assign(ruido.style, { position: 'fixed', inset: '0', zIndex: '1', pointerEvents: 'none' });
      const contexto = ruido.getContext('2d');
      const pixels = contexto.createImageData(ruido.width, ruido.height);
      for (let inicio = 0; inicio < pixels.data.length; inicio += 65536) crypto.getRandomValues(pixels.data.subarray(inicio, inicio + 65536));
      for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = 255;
      contexto.putImageData(pixels, 0, 0);
      document.body.append(ruido);
    });

    const corpo = await relatar(page, fakes);

    expect(bytesDe(corpo.privado.captura)).toBeLessThanOrEqual(TETO);
    const largura = larguraDoJpeg(corpo.privado.captura);
    expect(largura, 'nem a qualidade mais baixa cabe na largura inteira, então a largura desce').toBeLessThan(2880);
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

  test('o Reportar bug da Boas-vindas também leva a captura, só na parte privada', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(extensao.url('painel.html#boas-vindas'));
    const passos = page.getByRole('navigation', { name: 'Passos da configuração' });
    await passos.getByRole('button', { name: /Reportar bug/ }).click();

    const corpo = await enviarOQueAbriu(page, fakes);

    expect(corpo.publico.tela).toMatch(/^boas-vindas\//);
    expect(corpo.privado.captura).toMatch(/^data:image\/jpeg;base64,\/9j\//);
    expect(bytesDe(corpo.privado.captura)).toBeLessThanOrEqual(TETO);
    expect(JSON.stringify(corpo.publico)).not.toMatch(/captura|base64/);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o Reportar de Minerar de uma foto também leva a captura, só na parte privada', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true, geminiApiKey: 'chave-de-teste' });
    await page.goto(extensao.url('bookreader/bookreader.html'));
    await page.locator('header.foto-topo').getByRole('button', { name: 'Reportar', exact: true }).click();

    const corpo = await enviarOQueAbriu(page, fakes);

    expect(corpo.publico.tela).toBe('minerar-foto');
    expect(corpo.privado.captura).toMatch(/^data:image\/jpeg;base64,\/9j\//);
    expect(bytesDe(corpo.privado.captura)).toBeLessThanOrEqual(TETO);
    expect(JSON.stringify(corpo.publico)).not.toMatch(/captura|base64/);
    await estadoFinal(extensao, { pm_relato_consentido: true, geminiApiKey: 'chave-de-teste' });
  });
});
