'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const TETO_EM_BYTES = 1.5 * 1024 * 1024;
const CAPTURA_EM_JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const FRASE_PESSOAL = 'Eu nunca vou esquecer aquela noite em Lisboa';

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const bytesDaCaptura = captura => Buffer.from(captura.slice(captura.indexOf(',') + 1), 'base64');

async function abrirOChromium({ pasta, worker }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

function diferencaMediaNoRetangulo(page, captura, imagem, caixa) {
  return page.evaluate(async ({ captura, imagem, caixa }) => {
    const { innerWidth: largura, innerHeight: altura } = window;
    async function pixels(endereco) {
      const bitmap = await createImageBitmap(await (await fetch(endereco)).blob());
      const tela = new OffscreenCanvas(largura, altura);
      const contexto = tela.getContext('2d');
      contexto.drawImage(bitmap, 0, 0, largura, altura);
      return contexto.getImageData(Math.round(caixa.x), Math.round(caixa.y), Math.round(caixa.width), Math.round(caixa.height)).data;
    }
    const [a, b] = await Promise.all([pixels(captura), pixels(imagem)]);
    let soma = 0;
    for (let i = 0; i < a.length; i += 4) soma += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
    return soma / (a.length / 4) / 3;
  }, { captura, imagem: `data:image/png;base64,${imagem.toString('base64')}`, caixa });
}

async function prepararAExtensao(context, worker) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_relato_consentido: true, geminiApiKey: 'chave-de-teste', frases: [{ id: 1, texto: FRASE_PESSOAL, idioma: 'Inglês' }] });
  const origem = `chrome-extension://${new URL(sw.url()).host}/`;
  const manifesto = await sw.evaluate(() => chrome.runtime.getManifest());
  assert.ok(manifesto.host_permissions.includes('<all_urls>'), 'o manifest carregado pede <all_urls>');
  return {
    origem,
    lerTrilha: async () => ((await sw.evaluate(() => chrome.storage.local.get(['pm_log_trilha']))).pm_log_trilha ?? []).map(item => item.codigo),
    ultimoRelato: () => worker.relatos().at(-1)?.corpo,
    quantosRelatos: () => worker.relatos().length,
  };
}

async function relatarDe(page, extensao, { abrir, nome }) {
  const antes = extensao.quantosRelatos();
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  await abrir();
  await caixinha.waitFor();
  await page.screenshot({ path: evidencia(`${nome}-com-a-caixinha.png`) });
  await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).waitFor();
  assert.strictEqual(extensao.quantosRelatos(), antes + 1, `${nome}: um relato chegou ao Worker simulado`);
  return extensao.ultimoRelato();
}

function conferirACaptura(corpo, nome) {
  const { captura } = corpo.privado;
  assert.match(captura ?? '', CAPTURA_EM_JPEG, `${nome}: privado.captura é um JPEG em data URL`);
  const bytes = bytesDaCaptura(captura);
  assert.ok(bytes.length <= TETO_EM_BYTES, `${nome}: a captura tem ${bytes.length} bytes, acima do teto`);
  assert.ok(!JSON.stringify(corpo.publico).includes('base64'), `${nome}: nada da imagem na parte pública`);
  fs.writeFileSync(evidencia(`${nome}-captura-recebida.jpg`), bytes);
  return bytes.length;
}

async function oPainelSemACaixinhaNaImagem(context, extensao) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`${extensao.origem}painel/painel.html#frases`);
  const item = page.getByRole('button', { name: /Reportar bug/ });
  await item.waitFor();
  await page.mouse.move(0, 0);
  const semACaixinha = await page.screenshot({ animations: 'disabled' });
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  let caixa = null;
  let comACaixinha = null;
  const corpo = await relatarDe(page, extensao, {
    nome: '1-painel',
    abrir: async () => {
      await item.click();
      await caixinha.waitFor();
      caixa = await caixinha.boundingBox();
      comACaixinha = await page.screenshot({ animations: 'disabled' });
    },
  });
  const bytes = conferirACaptura(corpo, '1-painel');
  const pertoDaTelaDeAntes = await diferencaMediaNoRetangulo(page, corpo.privado.captura, semACaixinha, caixa);
  const pertoDaCaixinha = await diferencaMediaNoRetangulo(page, corpo.privado.captura, comACaixinha, caixa);
  assert.ok(pertoDaTelaDeAntes < 5, `no lugar da caixinha a captura é a tela de antes (diferença ${pertoDaTelaDeAntes.toFixed(1)})`);
  assert.ok(pertoDaCaixinha > pertoDaTelaDeAntes + 5, `a medida enxerga a caixinha quando ela está na imagem (diferença ${pertoDaCaixinha.toFixed(1)})`);
  await page.close();
  passo(`Painel: o relato chega com privado.captura em JPEG (${bytes} bytes, teto ${TETO_EM_BYTES}), nada dela no público, e no lugar da caixinha a imagem é a tela de antes (diferença ${pertoDaTelaDeAntes.toFixed(1)} contra ${pertoDaCaixinha.toFixed(1)} com a caixinha)`);
}

async function aJanelaGrandeFicaAbaixoDoTeto(context, extensao) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 2560, height: 1600 });
  await page.goto(`${extensao.origem}painel/painel.html#frases`);
  const corpo = await relatarDe(page, extensao, { nome: '2-painel-grande', abrir: () => page.getByRole('button', { name: /Reportar bug/ }).click() });
  const bytes = conferirACaptura(corpo, '2-painel-grande');
  const largura = await page.evaluate(async captura => (await createImageBitmap(await (await fetch(captura)).blob())).width, corpo.privado.captura);
  await page.close();
  passo(`janela de 2560 px: a captura (${largura} px de largura, ${bytes} bytes) fica abaixo do teto`);
}

async function aBoasVindasEAFoto(context, extensao) {
  const boasVindas = await context.newPage();
  await boasVindas.setViewportSize({ width: 1280, height: 800 });
  await boasVindas.goto(`${extensao.origem}painel/painel.html#boas-vindas`);
  const lista = boasVindas.getByRole('navigation', { name: 'Passos da configuração' });
  const doPasso = await relatarDe(boasVindas, extensao, { nome: '3-boas-vindas', abrir: () => lista.getByRole('button', { name: /Reportar bug/ }).click() });
  conferirACaptura(doPasso, '3-boas-vindas');
  assert.match(doPasso.publico.tela, /^boas-vindas\//);
  await boasVindas.close();

  const foto = await context.newPage();
  await foto.setViewportSize({ width: 1280, height: 800 });
  await foto.goto(`${extensao.origem}bookreader/bookreader.html`);
  const topo = foto.locator('header.foto-topo');
  const daFoto = await relatarDe(foto, extensao, { nome: '4-foto', abrir: () => topo.getByRole('button', { name: 'Reportar', exact: true }).click() });
  conferirACaptura(daFoto, '4-foto');
  assert.strictEqual(daFoto.publico.tela, 'minerar-foto');
  await foto.close();
  passo('Boas-vindas e Minerar de uma foto: o relato chega com a captura só no privado');
}

async function oPopupSemCaptura(context, extensao) {
  const page = await context.newPage();
  await page.goto(`${extensao.origem}popup/popup.html`);
  const corpo = await relatarDe(page, extensao, { nome: '5-popup', abrir: () => page.getByRole('banner').getByRole('button', { name: 'Reportar' }).click() });
  assert.ok(!('captura' in corpo.privado), 'o relato do popup chega sem captura');
  assert.ok(!(await extensao.lerTrilha()).includes('CAPTURAR_TELA falhou'), 'nenhuma captura falhou até aqui');
  await page.close();
  passo('popup: o relato chega sem captura, e a trilha não marca falha');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-976-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const context = await abrirOChromium({ pasta, worker });
  try {
    const extensao = await prepararAExtensao(context, worker);
    await oPainelSemACaixinhaNaImagem(context, extensao);
    await aJanelaGrandeFicaAbaixoDoTeto(context, extensao);
    await aBoasVindasEAFoto(context, extensao);
    await oPopupSemCaptura(context, extensao);
    const corpos = worker.relatos().map(relato => relato.corpo);
    assert.ok(!JSON.stringify(corpos.map(corpo => corpo.publico)).includes(FRASE_PESSOAL), 'a Frase não vai em nenhuma parte pública');
    passo('a Frase gravada não aparece em nenhuma parte pública dos relatos');
    fs.writeFileSync(evidencia('relatos-recebidos.json'), `${JSON.stringify(corpos.map(corpo => ({ ...corpo, privado: { ...corpo.privado, captura: corpo.privado.captura && `${corpo.privado.captura.slice(0, 40)}…` } })), null, 2)}\n`);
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
