'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { segurarAsRespostasDeMinerar, respostasSeguradas, soltarAsRespostasDeMinerar } = require(path.join(raiz, 'e2e', 'resposta-de-minerar'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const LEGENDAS = ['The quiet harbor woke before the gulls did.', 'A second line arrives on screen.', 'The third one is answered at once.'];
const MIN_12 = 'A mineração não respondeu';
const ESTILO = `<style>body{margin:0;background:#111;color:#eee;font-family:sans-serif}.player{position:relative;width:640px;height:360px;margin:24px}
video{width:640px;height:360px;background:#000;display:block}.janela{position:absolute;left:0;right:0;bottom:36px;text-align:center}
.texto{color:#fff;font-size:22px;background:rgba(0,0,0,.6);padding:2px 8px}</style>`;
const PLAYER = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Player de prova</title>${ESTILO}</head>
<body><div class="player"><video muted></video><div class="janela"><span class="texto" id="legenda">${LEGENDAS[0]}</span></div></div></body></html>`;

const passo = texto => console.log(`ok: ${texto}`);
const esperar = ms => new Promise(fim => setTimeout(fim, ms));

function subirOPlayer() {
  const servidor = http.createServer((pedido, resposta) => {
    const achou = new URL(pedido.url, 'http://x').pathname === '/player.html';
    resposta.writeHead(achou ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    resposta.end(achou ? PLAYER : '');
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${servidor.address().port}/player.html`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

function abrirOChromium({ pasta, worker }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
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
}

const aviso = page => page.getByRole('status');
const reportarDoAviso = page => aviso(page).getByRole('button', { name: 'Reportar', exact: true });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });

async function foto(page, nome) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) });
}

function guardar(nome, corpo) {
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), `${JSON.stringify(corpo, null, 2)}\n`);
}

async function ate(condicao, prazo, motivo) {
  const inicio = Date.now();
  while (!(await condicao())) {
    assert.ok(Date.now() - inicio < prazo, motivo);
    await esperar(50);
  }
}

async function conferirNoEsquemaDoWorker(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), corpo, 'o Worker aceita o relato sem tirar nenhum campo');
}

async function abrirOPlayer(context, url) {
  const page = await context.newPage();
  await page.goto(url);
  const botao = page.getByRole('button', { name: /^Minerar legenda/ });
  await botao.waitFor({ timeout: 8000 }).catch(async () => {
    await page.reload();
    await botao.waitFor();
  });
  await page.mouse.click(5, 5);
  return page;
}

const trocarALegenda = (page, texto) => page.locator('#legenda').evaluate((no, novo) => { no.textContent = novo; }, texto);
const textosGravados = extensao => extensao.serviceWorker.evaluate(() => chrome.storage.local.get({ frases: [] }).then(({ frases }) => frases.map(frase => frase.texto)));

async function minerarSemResposta(page, extensao) {
  await segurarAsRespostasDeMinerar(extensao);
  const inicio = Date.now();
  await page.keyboard.press('Alt+KeyS');
  await ate(async () => (await respostasSeguradas(extensao)) === 1, 5000, 'o service worker devia ter recebido o MINERAR');
  await esperar(Math.max(0, 2000 - (Date.now() - inicio)));
  assert.strictEqual(await page.getByText(MIN_12).count(), 0, 'aos 2 s o aviso ainda não apareceu');
  await ate(async () => (await page.getByText(MIN_12).count()) === 1, 3000, 'o aviso MIN-12 devia aparecer');
  return Date.now() - inicio;
}

async function oAvisoEOReportar(page, extensao, worker) {
  const passou = await minerarSemResposta(page, extensao);
  assert.ok(passou >= 2500 && passou < 3500, `o aviso apareceu em ${passou} ms, devia ser em 2,5 s`);
  assert.ok(await reportarDoAviso(page).isVisible(), 'o aviso tem Reportar');
  await foto(page, '1-sem-resposta-o-aviso-com-reportar.png');
  passo(`sem resposta do service worker, o aviso "${MIN_12}" aparece em ${passou} ms (nada aos 2 s), com Reportar`);

  await reportarDoAviso(page).click();
  await caixinha(page).waitFor();
  await caixinha(page).getByRole('button', { name: 'Enviar', exact: true }).click();
  await ate(() => worker.relatos().length === 1, 5000, 'o relato devia chegar ao Worker');
  const { corpo } = worker.relatos()[0];
  guardar('relato-sem-resposta.json', corpo);
  await conferirNoEsquemaDoWorker(corpo);
  assert.strictEqual(corpo.publico.tela, 'overlay');
  assert.strictEqual(corpo.publico.por, 'aviso-de-erro');
  assert.strictEqual(corpo.publico.codigo, 'MIN-12');
  assert.strictEqual(corpo.publico.video.ultimaTentativa, 'sem-resposta');
  assert.strictEqual(corpo.privado.ultimaTentativaDeMinerar, LEGENDAS[0]);
  assert.ok(!JSON.stringify(corpo.publico).includes('harbor'), 'a legenda não vai no público');
  passo('o Reportar do aviso manda ao Worker um relato que o esquema dele aceita inteiro: por aviso-de-erro, codigo MIN-12, ultimaTentativa sem-resposta, a legenda tentada só no privado');

  await soltarAsRespostasDeMinerar(extensao);
  await ate(async () => (await textosGravados(extensao)).length === 1, 5000, 'a Frase devia ser gravada ao soltar');
  assert.deepStrictEqual(await textosGravados(extensao), [LEGENDAS[0]]);
}

async function aRespostaAtrasadaTrocaOAviso(page, extensao) {
  await trocarALegenda(page, LEGENDAS[1]);
  await minerarSemResposta(page, extensao);
  await soltarAsRespostasDeMinerar(extensao);
  await ate(async () => (await aviso(page).textContent()).includes('Frase minerada'), 5000, 'a resposta atrasada devia trocar o aviso');
  assert.strictEqual(await page.getByText(MIN_12).count(), 0, 'o aviso MIN-12 saiu');
  assert.strictEqual(await reportarDoAviso(page).count(), 0, 'o Reportar do aviso saiu');
  await page.locator('perpetualminer-overlay').evaluate(host => Promise.allSettled(host.shadowRoot.getAnimations({ subtree: true }).map(animacao => animacao.finished)));
  await foto(page, '2-a-resposta-atrasada-troca-o-aviso.png');
  assert.deepStrictEqual(await textosGravados(extensao), [LEGENDAS[1], LEGENDAS[0]]);
  passo('a resposta que chega depois dos 2,5 s troca o aviso por "Frase minerada", e a Frase fica gravada');
}

async function aRespostaRapidaNaoAvisa(page, extensao) {
  await page.waitForTimeout(4000);
  await trocarALegenda(page, LEGENDAS[2]);
  const inicio = Date.now();
  await page.keyboard.press('Alt+KeyS');
  await ate(async () => (await aviso(page).textContent()).includes('Frase minerada'), 5000, 'a mineração devia responder');
  const respondeu = Date.now() - inicio;
  while (Date.now() - inicio < 4000) {
    assert.strictEqual(await page.getByText(MIN_12).count(), 0, 'o aviso MIN-12 não aparece quando a resposta chegou');
    await esperar(100);
  }
  assert.deepStrictEqual(await textosGravados(extensao), [LEGENDAS[2], LEGENDAS[1], LEGENDAS[0]]);
  passo(`a resposta que chega em ${respondeu} ms (antes de 2,5 s) não mostra o aviso em 4 s olhando`);
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-984-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const player = await subirOPlayer();
  const context = await abrirOChromium({ pasta, worker });
  try {
    const serviceWorker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const extensao = { serviceWorker };
    await serviceWorker.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
    console.log(`extensão: chrome-extension://${new URL(serviceWorker.url()).host}`);

    const page = await abrirOPlayer(context, player.url);
    await oAvisoEOReportar(page, extensao, worker);
    await aRespostaAtrasadaTrocaOAviso(page, extensao);
    await aRespostaRapidaNaoAvisa(page, extensao);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await player.fechar();
    await worker.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
