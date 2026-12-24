'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const TETO_EM_BYTES = 1.5 * 1024 * 1024;
const CAPTURA_EM_JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const PAUSA_PARA_NAO_PASSAR_DE_DUAS_CAPTURAS_POR_SEGUNDO_EM_MS = 1100;
const LEGENDA = 'The quiet harbor woke before the gulls did.';

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

function subirAsPaginas() {
  const servidor = http.createServer((pedido, resposta) => {
    const arquivo = path.join(raiz, 'e2e', 'pages', path.basename(new URL(pedido.url, 'http://x').pathname));
    const achou = fs.existsSync(arquivo) && arquivo.endsWith('.html');
    resposta.writeHead(achou ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    resposta.end(achou ? fs.readFileSync(arquivo) : '');
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    url: (pagina, host = '127.0.0.1') => `http://${host}:${servidor.address().port}/${pagina}`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

const abrirOChromium = ({ pasta, worker }) => chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
  channel: 'chromium',
  headless: !process.env.HEADED,
  viewport: { width: 1100, height: 720 },
  args: [
    `--disable-extensions-except=${raiz}`,
    `--load-extension=${raiz}`,
    `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
});

async function oWorkerAceita(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  const { captura, ...restoDoPrivado } = corpo.privado;
  const aceito = validar(corpo, ESQUEMA_DO_RELATO);
  const { captura: capturaAceita, ...restoAceito } = aceito.privado;
  assert.deepStrictEqual({ ...aceito, privado: restoAceito }, { ...corpo, privado: restoDoPrivado }, 'o Worker aceita o relato sem tirar nenhum campo');
  assert.deepStrictEqual(capturaAceita, { mime: 'image/jpeg', base64: captura.slice(captura.indexOf(',') + 1) }, 'o Worker guarda a captura como mime e base64, a mesma imagem');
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

async function prepararAExtensao(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_relato_consentido: true });
  const manifesto = await sw.evaluate(() => chrome.runtime.getManifest());
  assert.ok(manifesto.host_permissions.includes('<all_urls>'), 'o manifest carregado pede <all_urls>');
  return { sw };
}

const botaoDeMinerar = quadro => quadro.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
const caixinhaDe = (quadro, nome = 'Reportar um problema') => quadro.getByRole('dialog', { name: nome });

async function esperarORelato(worker, antes) {
  for (let tentativa = 0; tentativa < 200 && worker.relatos().length === antes; tentativa++) await esperar(50);
  const novos = worker.relatos().slice(antes);
  assert.strictEqual(novos.length, 1, 'um relato chegou ao Worker simulado');
  await oWorkerAceita(novos[0].corpo);
  return novos[0].corpo;
}

function conferirACaptura(corpo, nome) {
  const { captura } = corpo.privado;
  assert.match(captura ?? '', CAPTURA_EM_JPEG, `${nome}: privado.captura é um JPEG em data URL`);
  const bytes = Buffer.from(captura.slice(captura.indexOf(',') + 1), 'base64');
  assert.ok(bytes.length <= TETO_EM_BYTES, `${nome}: a captura tem ${bytes.length} bytes, acima do teto`);
  assert.ok(!JSON.stringify(corpo.publico).includes('base64'), `${nome}: nada da imagem na parte pública`);
  fs.writeFileSync(evidencia(`${nome}-captura-recebida.jpg`), bytes);
  return bytes.length;
}

async function enviar(quadro, nome = 'Reportar um problema') {
  await caixinhaDe(quadro, nome).getByRole('button', { name: 'Enviar', exact: true }).click();
  await quadro.getByRole('status').filter({ hasText: 'Relato enviado' }).waitFor();
}

async function oCirculoSemACaixinhaNaImagem(context, paginas, worker) {
  const page = await context.newPage();
  await page.goto(paginas.url('player.html'));
  await botaoDeMinerar(page).waitFor();
  await botaoDeMinerar(page).hover();
  await page.mouse.move(2, 2);
  const semACaixinha = await page.screenshot({ animations: 'disabled' });
  await botaoDeMinerar(page).hover();
  const antes = worker.relatos().length;
  await page.locator('perpetualminer-overlay .pm-fixo').click();
  await caixinhaDe(page).waitFor();
  const caixa = await caixinhaDe(page).boundingBox();
  const comACaixinha = await page.screenshot({ animations: 'disabled', path: evidencia('1-circulo-com-a-caixinha.png') });
  await enviar(page);
  const corpo = await esperarORelato(worker, antes);
  const bytes = conferirACaptura(corpo, '1-circulo');
  assert.strictEqual(corpo.publico.por, 'lugar-fixo');
  assert.strictEqual(corpo.privado.legenda.texto, LEGENDA);
  const daTelaDeAntes = await diferencaMediaNoRetangulo(page, corpo.privado.captura, semACaixinha, caixa);
  const daCaixinha = await diferencaMediaNoRetangulo(page, corpo.privado.captura, comACaixinha, caixa);
  assert.ok(daTelaDeAntes < 5, `no lugar da caixinha a captura é a tela de antes (diferença ${daTelaDeAntes.toFixed(1)})`);
  assert.ok(daCaixinha > daTelaDeAntes + 5, `a medida enxerga a caixinha quando ela está na imagem (diferença ${daCaixinha.toFixed(1)})`);
  await page.close();
  passo(`círculo no player: o relato chega com privado.captura em JPEG (${bytes} bytes, teto ${TETO_EM_BYTES}), nada dela no público, e no lugar da caixinha a imagem é a tela de antes (diferença ${daTelaDeAntes.toFixed(1)} contra ${daCaixinha.toFixed(1)} com a caixinha)`);
}

async function osOutrosCaminhosDoPlayer(context, paginas, worker) {
  const page = await context.newPage();
  await page.goto(paginas.url('player.html'));
  await botaoDeMinerar(page).waitFor();
  const porCaminho = {};

  let antes = worker.relatos().length;
  await page.keyboard.press('Alt+KeyS');
  await page.locator('perpetualminer-overlay .pm-fixo').filter({ hasText: 'Frase errada? Reportar' }).click();
  await caixinhaDe(page).waitFor();
  await enviar(page);
  porCaminho['frase-errada'] = await esperarORelato(worker, antes);

  await page.locator('#legenda').evaluate(no => no.remove());
  antes = worker.relatos().length;
  await page.keyboard.press('Alt+KeyS');
  await page.getByRole('status').getByRole('button', { name: 'Reportar', exact: true }).click();
  await caixinhaDe(page).waitFor();
  await page.screenshot({ path: evidencia('2-aviso-de-erro-com-a-caixinha.png') });
  await enviar(page);
  porCaminho['aviso-de-erro'] = await esperarORelato(worker, antes);

  await esperar(PAUSA_PARA_NAO_PASSAR_DE_DUAS_CAPTURAS_POR_SEGUNDO_EM_MS);
  antes = worker.relatos().length;
  await page.keyboard.press('Alt+KeyR');
  await caixinhaDe(page).waitFor();
  await enviar(page);
  porCaminho.atalho = await esperarORelato(worker, antes);

  for (const [por, corpo] of Object.entries(porCaminho)) {
    assert.strictEqual(corpo.publico.por, por);
    conferirACaptura(corpo, `2-${por}`);
  }
  await page.close();
  passo('o "Frase errada?", o Reportar do aviso de erro (MIN-04) e o Alt+R: cada relato chega com a captura só no privado, abaixo do teto');
}

async function oSiteSemSuporte(context, paginas, worker) {
  const page = await context.newPage();
  await page.goto(paginas.url('player-sem-legenda.html'));
  await botaoDeMinerar(page).waitFor();
  await page.keyboard.press('Alt+KeyS');
  await page.getByRole('status').filter({ hasText: 'Nenhuma legenda na tela' }).waitFor();
  await page.keyboard.press('Escape');
  const antes = worker.relatos().length;
  await page.getByRole('button', { name: 'Sem suporte · Minere a seleção ou peça o site', exact: true }).click();
  await caixinhaDe(page, 'Pedir este site').waitFor();
  await page.screenshot({ path: evidencia('3-site-sem-suporte-com-a-caixinha.png') });
  await enviar(page, 'Pedir este site');
  const corpo = await esperarORelato(worker, antes);
  assert.strictEqual(corpo.publico.por, 'site-sem-suporte');
  const bytes = conferirACaptura(corpo, '3-site-sem-suporte');
  await page.close();
  passo(`site sem suporte (o círculo do player): o relato chega com a captura (${bytes} bytes) só no privado`);
}

async function oPlayerNumIframeDeOutraOrigem(context, paginas, worker) {
  const page = await context.newPage();
  await page.goto(paginas.url(`player-em-iframe.html?player=${encodeURIComponent(paginas.url('player.html', 'localhost'))}`));
  const player = page.frameLocator('#player');
  await botaoDeMinerar(player).waitFor();
  await botaoDeMinerar(player).hover();
  const antes = worker.relatos().length;
  await player.locator('perpetualminer-overlay .pm-fixo').click();
  await caixinhaDe(player).waitFor();
  const [doIframe, daCaixinha] = [await page.locator('#player').boundingBox(), await caixinhaDe(player).boundingBox()];
  assert.ok(daCaixinha.x >= doIframe.x && daCaixinha.x + daCaixinha.width <= doIframe.x + doIframe.width, 'a caixinha fica dentro do iframe');
  await enviar(player);
  const corpo = await esperarORelato(worker, antes);
  const bytes = conferirACaptura(corpo, '4-iframe');
  const largura = await page.evaluate(async captura => (await createImageBitmap(await (await fetch(captura)).blob())).width, corpo.privado.captura);
  assert.ok(largura >= 1000, `a captura é da aba inteira (${largura} px de largura), não só do iframe`);
  await page.close();
  passo(`player num iframe de outra origem (localhost dentro de 127.0.0.1): a captura da aba inteira (${largura} px, ${bytes} bytes) chega só no privado`);
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-985-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const paginas = await subirAsPaginas();
  const context = await abrirOChromium({ pasta, worker });
  try {
    await prepararAExtensao(context);
    await oCirculoSemACaixinhaNaImagem(context, paginas, worker);
    await osOutrosCaminhosDoPlayer(context, paginas, worker);
    await oSiteSemSuporte(context, paginas, worker);
    await oPlayerNumIframeDeOutraOrigem(context, paginas, worker);
    const corpos = worker.relatos().map(relato => relato.corpo);
    fs.writeFileSync(evidencia('relatos-recebidos.json'), `${JSON.stringify(corpos.map(corpo => ({ ...corpo, privado: { ...corpo.privado, captura: corpo.privado.captura && `${corpo.privado.captura.slice(0, 40)}…` } })), null, 2)}\n`);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await paginas.fechar();
    await worker.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
