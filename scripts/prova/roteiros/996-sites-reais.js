'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));

const YOUTUBE = process.env.PROVA_YOUTUBE || 'https://www.youtube.com/watch?v=8jPQjjsBbIc';
const VIMEO = process.env.PROVA_VIMEO || 'https://player.vimeo.com/video/76979871';
const passo = texto => console.log(`ok: ${texto}`);
const esperar = ms => new Promise(fim => setTimeout(fim, ms));

function abrirOChromium(pasta) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: false,
    viewport: null,
    args: [`--disable-extensions-except=${raiz}`, `--load-extension=${raiz}`, '--window-size=1280,800', '--window-position=0,0', '--no-proxy-server'],
  });
}

async function semear(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
}

async function foto(page, nome) {
  await esperar(300);
  await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) });
}

const dialogo = page => page.locator('perpetualminer-overlay [role=dialog]');
const campoDe = page => dialogo(page).locator('textarea');
const botaoDe = page => page.locator('perpetualminer-overlay button.pm-botao').first();
const circuloDe = page => page.locator('perpetualminer-overlay .pm-fixo').first();

async function estadoDoVideo(page) {
  return page.evaluate(() => {
    const video = [...document.querySelectorAll('video')].sort((a, b) => b.clientWidth - a.clientWidth)[0];
    return { pausado: video.paused, tempo: Math.round(video.currentTime * 10) / 10, mudo: video.muted, volume: video.volume, telaCheia: Boolean(document.fullscreenElement) };
  });
}

async function passarSobreOVideo(page) {
  const caixa = await page.locator('video').first().boundingBox();
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2, { steps: 5 });
}

async function abrirACaixinha(page) {
  await page.bringToFront();
  await passarSobreOVideo(page);
  await botaoDe(page).hover();
  await circuloDe(page).waitFor({ state: 'visible' });
  await esperar(500);
  await circuloDe(page).click({ timeout: 10000 });
  await dialogo(page).waitFor();
  await campoDe(page).waitFor();
  await page.waitForFunction(() => document.hasFocus());
}

async function digitarNaCaixinha(page, nome) {
  const antes = await estadoDoVideo(page);
  await campoDe(page).click();
  for (const tecla of ['a', ' ', 'k', 'f', 'b']) {
    await page.keyboard.press(tecla === ' ' ? 'Space' : tecla);
    await esperar(300);
    console.log(`info: ${nome} depois de ${JSON.stringify(tecla)}: campo ${JSON.stringify(await campoDe(page).inputValue())}, foco ${await page.evaluate(() => document.activeElement?.tagName)}, ${JSON.stringify(await estadoDoVideo(page))}`);
  }
  await esperar(800);
  const depois = await estadoDoVideo(page);
  const valor = await campoDe(page).inputValue();
  await foto(page, `${nome}-teclas-na-caixinha.png`);
  assert.strictEqual(valor, 'a kfb', `${nome}: o campo recebeu o que foi digitado (recebeu ${JSON.stringify(valor)})`);
  assert.strictEqual(depois.pausado, antes.pausado, `${nome}: o vídeo não tocou nem pausou com espaço e k (antes ${JSON.stringify(antes)}, depois ${JSON.stringify(depois)})`);
  assert.strictEqual(depois.telaCheia, false, `${nome}: o f não pôs o player em tela cheia`);
  passo(`${nome}: espaço, k e f digitados na caixinha ficam no campo; o vídeo segue pausado e fora da tela cheia`);
}

async function fecharPeloEsc(page, nome, { aberta }) {
  await page.keyboard.press('Escape');
  await esperar(800);
  const aindaAberta = await dialogo(page).count();
  assert.strictEqual(aindaAberta, aberta ? 1 : 0, `${nome}: a caixinha ${aberta ? 'ficou' : 'fechou'} com o Esc`);
}

async function noYoutube(context, pasta) {
  const page = await context.newPage();
  await page.goto(YOUTUBE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const aceitar = page.getByRole('button', { name: /Accept all|Aceitar tudo|Reject all|Rejeitar tudo/i }).first();
  if (await aceitar.isVisible({ timeout: 4000 }).catch(() => false)) await aceitar.click();
  await page.locator('video').first().waitFor();
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 3, null, { timeout: 60000 });
  await page.evaluate(() => document.querySelector('video').play());
  await esperar(4000);
  const anuncio = page.locator('.ytp-ad-skip-button, .ytp-skip-ad-button, .ytp-ad-skip-button-modern').first();
  if (await anuncio.isVisible({ timeout: 6000 }).catch(() => false)) await anuncio.click();
  await page.evaluate(() => document.querySelector('video').play());
  await passarSobreOVideo(page);
  await botaoDe(page).waitFor({ state: 'attached', timeout: 30000 });

  await abrirACaixinha(page);
  assert.strictEqual((await estadoDoVideo(page)).pausado, true, 'youtube: o vídeo pausou ao abrir a caixinha');
  await foto(page, 'youtube-caixinha.png');
  await digitarNaCaixinha(page, 'youtube');
  await fecharPeloEsc(page, 'youtube', { aberta: false });
  assert.strictEqual((await estadoDoVideo(page)).pausado, false, 'youtube: o vídeo volta a tocar ao fechar');
  passo('youtube: o Esc fecha a caixinha e o vídeo que tocava volta a tocar');
  return page;
}

async function emTelaCheia(page) {
  await page.bringToFront();
  await page.locator('.ytp-fullscreen-button').click();
  await page.waitForFunction(() => Boolean(document.fullscreenElement));
  await esperar(1500);
  await abrirACaixinha(page);
  await foto(page, 'tela-cheia-caixinha.png');
  const [daCaixinha, janela] = [await dialogo(page).boundingBox(), await page.evaluate(() => ({ largura: innerWidth, altura: innerHeight }))];
  assert.ok(daCaixinha.x >= 0 && daCaixinha.y >= 0 && daCaixinha.x + daCaixinha.width <= janela.largura && daCaixinha.y + daCaixinha.height <= janela.altura, 'a caixinha cabe na tela cheia');
  passo('tela cheia de verdade: o círculo e a caixinha aparecem dentro do player e cabem na tela');
  await page.keyboard.press('Escape');
  await esperar(1500);
  const saiu = !(await estadoDoVideo(page)).telaCheia;
  const caixinha = await dialogo(page).count();
  console.log(`info: com o Esc (evento do Playwright) em tela cheia, a tela cheia ${saiu ? 'saiu' : 'continuou'} e a caixinha ${caixinha ? 'ficou aberta' : 'fechou'}`);
  await foto(page, 'tela-cheia-depois-do-esc.png');
  if (caixinha) {
    await campoDe(page).click();
    await page.keyboard.press('Escape');
    await esperar(800);
    assert.strictEqual(await dialogo(page).count(), 0, 'um segundo Esc fecha a caixinha que ficou');
    passo('tela cheia de verdade: o primeiro Esc é do navegador (sai da tela cheia), o segundo fecha a caixinha');
  }
}

async function noVimeo(context) {
  const page = await context.newPage();
  await page.goto(VIMEO, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.locator('video').first().waitFor({ timeout: 30000 });
  for (let i = 0; i < 20 && await page.evaluate(() => document.querySelector('video').paused); i += 1) {
    await page.evaluate(() => { document.querySelector('video').play().catch(() => {}); });
    await esperar(1500);
  }
  assert.strictEqual((await estadoDoVideo(page)).pausado, false, 'vimeo: o vídeo toca');
  await passarSobreOVideo(page);
  await botaoDe(page).waitFor({ state: 'attached', timeout: 30000 });
  await abrirACaixinha(page);
  assert.strictEqual((await estadoDoVideo(page)).pausado, true, 'vimeo: o vídeo pausou ao abrir a caixinha');
  await digitarNaCaixinha(page, 'vimeo');
  await fecharPeloEsc(page, 'vimeo', { aberta: false });
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-sites-reais-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const quais = process.argv.slice(3);
  const quer = nome => !quais.length || quais.includes(nome);
  const context = await abrirOChromium(pasta);
  try {
    await semear(context);
    let youtube = null;
    if (quer('youtube') || quer('tela-cheia')) youtube = await noYoutube(context, pasta);
    if (quer('tela-cheia')) await emTelaCheia(youtube);
    if (quer('vimeo')) await noVimeo(context);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
