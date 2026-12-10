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

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const SEGREDO_DO_ENDERECO = 'token-secreto-da-ana';
const CAMINHO = `/player.html?sessao=${SEGREDO_DO_ENDERECO}#minuto-3`;
const PAGINA = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Player de prova</title>
<style>body{margin:0;background:#111;font-family:sans-serif}.player{position:relative;width:640px;height:360px;margin:24px}
video{width:640px;height:360px;background:#000;display:block}.janela{position:absolute;left:0;right:0;bottom:36px;text-align:center}
.texto{color:#fff;font-size:22px;background:rgba(0,0,0,.6);padding:2px 8px}</style></head>
<body><div class="player"><video muted></video><div class="janela"><span class="texto" id="legenda">${LEGENDA}</span></div></div></body></html>`;

const passo = texto => console.log(`ok: ${texto}`);

function subirOPlayer() {
  const servidor = http.createServer((pedido, resposta) => {
    resposta.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    resposta.end(PAGINA);
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    endereco: `http://127.0.0.1:${servidor.address().port}${CAMINHO}`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

function abrirOChromium({ pasta, worker }) {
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

async function abrirOPlayer(context, player, { tocando = false } = {}) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1000, height: 480 });
  await page.goto(player.endereco);
  const botao = page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
  await botao.waitFor({ timeout: 8000 }).catch(async () => {
    await page.reload();
    await botao.waitFor();
  });
  if (tocando) {
    await page.evaluate(async () => {
      const tela = document.createElement('canvas');
      tela.getContext('2d').fillRect(0, 0, 1, 1);
      const video = document.querySelector('video');
      video.srcObject = tela.captureStream();
      await video.play();
    });
  }
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  return {
    page,
    botao,
    caixinha,
    campo: caixinha.getByRole('textbox', { name: 'O que aconteceu?' }),
    enviar: caixinha.getByRole('button', { name: 'Enviar', exact: true }),
    aviso: page.getByRole('status'),
    circulo: page.locator('perpetualminer-overlay .pm-fixo'),
    tocando: () => page.evaluate(() => !document.querySelector('video').paused),
    foto: async nome => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }); },
  };
}

async function abrirESemear(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
}

async function dentroDoPlayer({ page, caixinha }) {
  const [doPlayer, daCaixinha] = [await page.locator('.player').boundingBox(), await caixinha.boundingBox()];
  assert.ok(daCaixinha.x >= doPlayer.x && daCaixinha.y >= doPlayer.y, 'a caixinha começa dentro do player');
  assert.ok(daCaixinha.x + daCaixinha.width <= doPlayer.x + doPlayer.width, 'a caixinha termina dentro do player (largura)');
  assert.ok(daCaixinha.y + daCaixinha.height <= doPlayer.y + doPlayer.height, 'a caixinha termina dentro do player (altura)');
}

async function receber(worker, quantos) {
  for (let i = 0; i < 50 && worker.relatos().length < quantos; i += 1) await new Promise(fim => setTimeout(fim, 100));
  assert.strictEqual(worker.relatos().length, quantos, `o Worker devia ter ${quantos} relato(s)`);
  return worker.relatos()[quantos - 1].corpo;
}

async function conferirNoEsquemaDoWorker(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), corpo, 'o Worker aceita o relato sem tirar nenhum campo');
}

function guardar(nome, corpo) {
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), `${JSON.stringify(corpo, null, 2)}\n`);
}

function semSegredo(corpo) {
  assert.ok(!JSON.stringify(corpo).includes(SEGREDO_DO_ENDERECO), 'a parte do endereço depois do ? e do # não sai');
}

async function lugarFixo(context, player, worker) {
  const v = await abrirOPlayer(context, player, { tocando: true });
  assert.strictEqual(await v.circulo.isVisible(), false, 'sem o mouse no botão não há círculo');
  await v.botao.hover();
  await v.circulo.waitFor();
  await v.foto('1-circulo-no-hover.png');
  passo('o círculo com o inseto aparece acima do botão de minerar com o mouse em cima');
  await v.circulo.click();
  await v.caixinha.waitFor();
  await dentroDoPlayer(v);
  assert.strictEqual(await v.tocando(), false, 'o vídeo pausa ao abrir');
  await v.foto('2-caixinha-no-player.png');
  await v.page.keyboard.press('Escape');
  await v.caixinha.waitFor({ state: 'hidden' });
  assert.strictEqual(await v.tocando(), true, 'o vídeo que tocava volta ao fechar');
  passo('a caixinha abre dentro do player, o vídeo pausa e volta ao fechar');
  await v.botao.hover();
  await v.circulo.click();
  await v.campo.fill('A legenda não aparece no meu player');
  await v.enviar.click();
  const corpo = await receber(worker, 1);
  await conferirNoEsquemaDoWorker(corpo);
  semSegredo(corpo);
  guardar('relato-lugar-fixo.json', corpo);
  const { publico, privado } = corpo;
  assert.strictEqual(publico.por, 'lugar-fixo');
  assert.strictEqual(publico.tela, 'overlay');
  assert.strictEqual(publico.video.fonte, 'web');
  assert.strictEqual(publico.video.leitor, 'visual');
  assert.strictEqual(publico.video.videos, 1);
  assert.strictEqual(publico.video.telaCheia, false);
  assert.strictEqual(publico.video.tocando, true, 'o vídeo tocava quando a caixinha abriu');
  assert.strictEqual(publico.video.botao, 'no-player');
  assert.strictEqual(publico.video.ultimaTentativa, null);
  assert.ok(privado.endereco.endsWith('/player.html'), 'o endereço sai limpo');
  assert.strictEqual(privado.legenda.texto, LEGENDA);
  assert.strictEqual(privado.legenda.forma[0].tag, 'span');
  assert.ok(privado.legenda.forma.length <= 4);
  assert.strictEqual(typeof privado.tempoDoVideo.atual, 'number');
  assert.strictEqual(privado.tempoDoVideo.duracao, undefined, 'a transmissão ao vivo não tem duração');
  assert.strictEqual(privado.frase, undefined, 'sem minerar nada não há Frase');
  passo('o relato do círculo leva a parte pública do vídeo e a privada (endereço limpo, legenda e sua forma, tempo), sem Frase');
  await v.page.close();
}

async function fraseErrada(context, player, worker) {
  const v = await abrirOPlayer(context, player);
  await v.page.keyboard.press('Alt+KeyS');
  await v.circulo.waitFor();
  assert.ok((await v.circulo.textContent()).includes('Frase errada? Reportar'));
  await v.foto('3-frase-errada.png');
  passo('depois de minerar, o círculo abre sozinho como "Frase errada? Reportar" com o aviso "Frase minerada"');
  await v.circulo.click();
  await v.caixinha.waitFor();
  await v.enviar.click();
  const corpo = await receber(worker, 2);
  await conferirNoEsquemaDoWorker(corpo);
  semSegredo(corpo);
  guardar('relato-frase-errada.json', corpo);
  assert.strictEqual(corpo.publico.por, 'frase-errada');
  assert.ok(['MIN-01', 'MIN-02'].includes(corpo.publico.video.ultimaTentativa));
  assert.strictEqual(corpo.publico.video.idiomaDaCaptura, 'en');
  assert.strictEqual(corpo.privado.frase.texto, LEGENDA);
  assert.ok(Array.isArray(corpo.privado.frase.palavras));
  passo('o relato do "Frase errada?" leva a Frase com Palavras e Contexto e o resultado da última tentativa');
  await v.page.close();
}

async function avisoDeErro(context, player, worker) {
  const v = await abrirOPlayer(context, player);
  await v.page.locator('#legenda').evaluate(no => no.remove());
  await v.page.keyboard.press('Alt+KeyS');
  const reportar = v.aviso.getByRole('button', { name: 'Reportar', exact: true });
  await reportar.waitFor();
  await v.foto('4-aviso-de-falha-com-reportar.png');
  passo('o aviso de falha (MIN-04) traz "Reportar" dentro da mensagem');
  await reportar.click();
  await v.caixinha.waitFor();
  await v.enviar.click();
  const corpo = await receber(worker, 3);
  await conferirNoEsquemaDoWorker(corpo);
  guardar('relato-aviso-de-erro.json', corpo);
  assert.strictEqual(corpo.publico.por, 'aviso-de-erro');
  assert.strictEqual(corpo.publico.codigo, 'MIN-04');
  assert.strictEqual(corpo.publico.video.ultimaTentativa, 'MIN-04');
  passo('o relato do aviso diz "aviso-de-erro" com o código MIN-04');
  await v.page.close();
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-relato-video-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const player = await subirOPlayer();
  const context = await abrirOChromium({ pasta, worker });
  try {
    await abrirESemear(context);
    await lugarFixo(context, player, worker);
    await fraseErrada(context, player, worker);
    await avisoDeErro(context, player, worker);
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
