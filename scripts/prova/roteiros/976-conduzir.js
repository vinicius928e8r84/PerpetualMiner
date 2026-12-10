'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const TETO = 1.5 * 1024 * 1024;
const JPEG = /^data:image\/jpeg;base64,\/9j\//;

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const guardar = (nome, dados) => fs.writeFileSync(evidencia(nome), `${JSON.stringify(dados, null, 2)}\n`);
const bytesDaImagem = dataUrl => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');
const esperar = ms => new Promise(resolve => { setTimeout(resolve, ms); });

async function abrirOChromium({ pasta, worker }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    viewport: { width: 1280, height: 800 },
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

async function oWorkerAceita(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  const aceito = validar(corpo, ESQUEMA_DO_RELATO);
  if (corpo.privado.captura) {
    const { mime, base64 } = aceito.privado.captura;
    assert.strictEqual(`data:${mime};base64,${base64}`, corpo.privado.captura, 'o Worker aceita a captura como ela chegou');
  }
  assert.deepStrictEqual(Object.keys(aceito.privado).sort(), Object.keys(corpo.privado).sort(), 'o Worker não tira nenhum campo da parte privada');
}

async function relatoQueChega(worker, acao) {
  const antes = worker.relatos().length;
  await acao();
  for (let tentativa = 0; tentativa < 200 && worker.relatos().length === antes; tentativa++) await esperar(50);
  const novos = worker.relatos().slice(antes);
  assert.strictEqual(novos.length, 1, 'um clique em Enviar, um relato');
  return novos[0].corpo;
}

async function medirAImagem(page, imagem, area) {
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
const pngEmDataUrl = buffer => `data:image/png;base64,${buffer.toString('base64')}`;

function telaDoPainel(page) {
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  return {
    caixinha,
    item: page.getByRole('button', { name: /Reportar bug/ }),
    enviar: caixinha.getByRole('button', { name: 'Enviar', exact: true }),
  };
}

async function capturaDoPainelSemACaixinha(context, worker, idDaExtensao) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${idDaExtensao}/painel/painel.html#configuracoes`);
  const { caixinha, item, enviar } = telaDoPainel(page);
  await item.waitFor();
  await page.bringToFront();
  const semACaixinha = await page.screenshot({ path: evidencia('1-painel-antes-do-clique.png') });
  let comACaixinha = null;
  let dialogo = null;
  const corpo = await relatoQueChega(worker, async () => {
    await item.click();
    await caixinha.waitFor();
    await page.getByRole('textbox', { name: 'O que aconteceu?' }).fill('a captura vai junto?');
    comACaixinha = await page.screenshot({ path: evidencia('2-painel-com-a-caixinha.png') });
    dialogo = await caixinha.boundingBox();
    await enviar.click();
  });
  guardar('relato-do-painel.json', { ...corpo, privado: { ...corpo.privado, captura: `${corpo.privado.captura.slice(0, 60)}…` } });
  assert.match(corpo.privado.captura, JPEG, 'a captura é um JPEG em data URL');
  const bytes = bytesDaImagem(corpo.privado.captura);
  fs.writeFileSync(evidencia('3-captura-que-chegou-ao-worker.jpg'), bytes);
  assert.ok(bytes.length <= TETO, `a captura cabe no teto: ${bytes.length} bytes`);
  assert.doesNotMatch(JSON.stringify(corpo.publico), /captura|base64/, 'a captura não vai na parte pública');
  await oWorkerAceita(corpo);
  const captura = await medirAImagem(page, corpo.privado.captura, dialogo);
  const { media: antes } = await medirAImagem(page, pngEmDataUrl(semACaixinha), dialogo);
  const { media: aberta } = await medirAImagem(page, pngEmDataUrl(comACaixinha), dialogo);
  assert.ok(distancia(antes, aberta) > 10, 'a caixinha muda a área onde ela aparece');
  assert.ok(distancia(captura.media, antes) < distancia(captura.media, aberta), `a captura mostra o Painel sem a caixinha (${distancia(captura.media, antes).toFixed(1)} do Painel, ${distancia(captura.media, aberta).toFixed(1)} da caixinha)`);
  passo(`o relato do Painel chega ao Worker com a captura (${captura.largura}×${captura.altura}, ${bytes.length} bytes) só na parte privada, aceita pelo esquema, e sem a caixinha na imagem`);
  await page.close();
}

async function janelaGrandeReduzida(context, worker, idDaExtensao) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 3840, height: 2160 });
  await page.goto(`chrome-extension://${idDaExtensao}/painel/painel.html#frases`);
  const { caixinha, item, enviar } = telaDoPainel(page);
  await item.waitFor();
  await page.bringToFront();
  const naLarguraInteira = await page.evaluate(async function cobrirAJanelaDeRuido() {
    const ruido = document.createElement('canvas');
    ruido.width = window.innerWidth;
    ruido.height = window.innerHeight;
    Object.assign(ruido.style, { position: 'fixed', inset: '0', zIndex: '1', pointerEvents: 'none' });
    const contexto = ruido.getContext('2d');
    const pixels = contexto.createImageData(ruido.width, ruido.height);
    for (let i = 0; i < pixels.data.length; i += 1) pixels.data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
    contexto.putImageData(pixels, 0, 0);
    document.body.append(ruido);
    return (await new Promise(resolve => { ruido.toBlob(resolve, 'image/jpeg', 0.5); })).size;
  });
  assert.ok(naLarguraInteira > TETO, `nem a qualidade mais baixa cabe na largura inteira: ${naLarguraInteira} bytes`);
  const corpo = await relatoQueChega(worker, async () => {
    await item.click();
    await caixinha.waitFor();
    await enviar.click();
  });
  const bytes = bytesDaImagem(corpo.privado.captura);
  fs.writeFileSync(evidencia('4-captura-da-janela-grande.jpg'), bytes);
  const { largura, altura } = await medirAImagem(page, corpo.privado.captura, null);
  assert.ok(bytes.length <= TETO, `a captura da janela grande cabe no teto: ${bytes.length} bytes`);
  assert.ok(largura < 3840 && largura >= 320, `a largura foi reduzida: ${largura}`);
  await oWorkerAceita(corpo);
  passo(`a janela de 3840×2160 cheia de ruído (${naLarguraInteira} bytes em JPEG 0,5 na largura inteira) chega reduzida a ${largura}×${altura}, ${bytes.length} bytes`);
  await page.close();
}

const TELAS_QUE_TAMBEM_CAPTURAM = [
  { nome: 'Boas-vindas', endereco: 'painel/painel.html#boas-vindas', tela: /^boas-vindas\//, arquivo: '6-captura-da-boas-vindas.jpg', botao: page => page.getByRole('navigation', { name: 'Passos da configuração' }).getByRole('button', { name: /Reportar bug/ }) },
  { nome: 'Minerar de uma foto', endereco: 'bookreader/bookreader.html', tela: /^minerar-foto$/, arquivo: '7-captura-de-minerar-de-uma-foto.jpg', botao: page => page.locator('header.foto-topo').getByRole('button', { name: 'Reportar', exact: true }) },
];

async function outraTelaComCaptura(context, worker, idDaExtensao, { nome, endereco, tela, arquivo, botao }) {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${idDaExtensao}/${endereco}`);
  await botao(page).waitFor();
  await page.bringToFront();
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  const corpo = await relatoQueChega(worker, async () => {
    await botao(page).click();
    await caixinha.waitFor();
    await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  });
  assert.match(corpo.publico.tela, tela);
  assert.match(corpo.privado.captura ?? '', JPEG, `a captura da ${nome} é um JPEG em data URL`);
  const bytes = bytesDaImagem(corpo.privado.captura);
  fs.writeFileSync(evidencia(arquivo), bytes);
  assert.ok(bytes.length <= TETO, `a captura cabe no teto: ${bytes.length} bytes`);
  assert.doesNotMatch(JSON.stringify(corpo.publico), /captura|base64/, 'a captura não vai na parte pública');
  await oWorkerAceita(corpo);
  passo(`o Reportar de ${nome} (tela ${corpo.publico.tela}) leva a captura, ${bytes.length} bytes, só na parte privada, aceita pelo esquema`);
  await page.close();
}

async function popupSemCaptura(context, worker, idDaExtensao) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 340, height: 600 });
  await page.goto(`chrome-extension://${idDaExtensao}/popup/popup.html`);
  await page.bringToFront();
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  const corpo = await relatoQueChega(worker, async () => {
    await page.getByRole('button', { name: /Reportar/ }).first().click();
    await caixinha.waitFor();
    await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  });
  guardar('relato-do-popup.json', corpo);
  assert.strictEqual(corpo.publico.tela, 'popup');
  assert.ok(!('captura' in corpo.privado), 'o popup vai sem captura');
  passo('o relato do popup vai sem captura');
  await page.close();
}

async function falhaNaoImpede(context, worker, sw, idDaExtensao) {
  await sw.evaluate(() => {
    globalThis.capturaDeVerdade = chrome.tabs.captureVisibleTab;
    chrome.tabs.captureVisibleTab = async () => { throw new Error('captura recusada na prova'); };
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${idDaExtensao}/painel/painel.html#frases`);
  const { caixinha, item, enviar } = telaDoPainel(page);
  await item.waitFor();
  await page.bringToFront();
  const corpo = await relatoQueChega(worker, async () => {
    await item.click();
    await caixinha.waitFor();
    await enviar.click();
  });
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).waitFor();
  await page.screenshot({ path: evidencia('5-relato-enviado-sem-captura.png') });
  guardar('relato-sem-captura.json', corpo);
  assert.ok(!('captura' in corpo.privado), 'o relato sai sem imagem');
  assert.ok(corpo.publico.trilha.some(({ tipo, codigo, resultado }) => tipo === 'acao' && codigo === 'CAPTURAR_A_TELA' && resultado === 'falhou'), 'a trilha marca a falha');
  await oWorkerAceita(corpo);
  await sw.evaluate(() => { chrome.tabs.captureVisibleTab = globalThis.capturaDeVerdade; });
  passo('com a captura recusada no service worker, o relato sai sem imagem, "Relato enviado" aparece e a trilha tem acao CAPTURAR_A_TELA falhou');
  await page.close();
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-976-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const context = await abrirOChromium({ pasta, worker });
  try {
    const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const idDaExtensao = new URL(sw.url()).host;
    await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_relato_consentido: true, geminiApiKey: 'chave-da-prova' });
    await capturaDoPainelSemACaixinha(context, worker, idDaExtensao);
    await janelaGrandeReduzida(context, worker, idDaExtensao);
    for (const outra of TELAS_QUE_TAMBEM_CAPTURAM) await outraTelaComCaptura(context, worker, idDaExtensao, outra);
    await popupSemCaptura(context, worker, idDaExtensao);
    await falhaNaoImpede(context, worker, sw, idDaExtensao);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await worker.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
