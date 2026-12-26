import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(aqui, '../../e2e/package.json'))('@playwright/test');
const fotos = process.argv[2];
if (!fotos) throw new Error('uso: node conferir.mjs <pasta das fotos>');
mkdirSync(fotos, { recursive: true });

const navegador = await chromium.launch({ channel: 'chromium' });
const medidas = [];
for (const [nome, tela] of Object.entries({
  390: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  'celular-deitado': { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  1366: { viewport: { width: 1366, height: 768 } },
})) {
  const pagina = await navegador.newPage(tela);
  const erros = [];
  pagina.on('console', m => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
  pagina.on('pageerror', e => erros.push(String(e)));
  await pagina.goto(pathToFileURL(path.join(aqui, 'index.html')).href);
  const caixa = pagina.locator('.caixa');
  const toque = Boolean(tela.hasTouch);
  const parar = () => (toque ? pagina.locator('video').tap({ position: { x: 60, y: 60 } }) : pagina.keyboard.press('Space'));
  const pedido = n => (toque ? pagina.locator('.caixa li button').nth(n - 1).tap() : pagina.keyboard.press(String(n)));
  const abrir = () => (toque ? pagina.locator('.dica').tap() : pagina.keyboard.press('p'));
  const ate = t => pagina.waitForFunction(t => document.querySelector('video').currentTime > t, t, { timeout: 40000 });
  const foto = async passo => {
    medidas.push({ tela: nome, passo, coberto: `${(await pagina.evaluate(() => window.assistente.coberto())).toFixed(1)}%` });
    await pagina.screenshot({ path: path.join(fotos, `${nome}-${passo}.png`) });
  };
  const espera = async texto => { await pagina.waitForFunction(t => document.querySelector('#pm-na-pausa').shadowRoot.querySelector('.caixa').textContent.includes(t), texto, { timeout: 4000 }); };
  const tocarNaPalavra = async palavra => {
    const ponto = await pagina.evaluate(palavra => {
      const no = document.querySelector('.caption-text').firstChild, r = document.createRange(), i = no.data.indexOf(palavra);
      r.setStart(no, i); r.setEnd(no, i + palavra.length);
      const a = r.getBoundingClientRect();
      return { x: a.left + a.width / 2, y: a.top + a.height / 2 };
    }, palavra);
    await (toque ? pagina.touchscreen.tap(ponto.x, ponto.y) : pagina.mouse.click(ponto.x, ponto.y));
  };

  await pagina.waitForTimeout(400);
  await foto('0-antes');
  await (toque ? pagina.locator('.comecar').tap() : pagina.keyboard.press('Space'));
  await ate(4.8);
  assert.equal(await caixa.isVisible(), false, 'nada abre com o vídeo tocando');
  await foto('1-tocando');
  await parar();
  await espera('mesmo assim');
  await foto('2-frase');
  await tocarNaPalavra('rowed');
  await espera('Remou');
  await foto('3-palavra');
  if (!toque) {
    await pagina.keyboard.press('ArrowRight');
    await espera('out: ');
  }
  await abrir();
  await espera('Do que se trata');
  await foto('4-pedidos');
  await pedido(1);
  await espera('Nora mora');
  await abrir(); await pedido(2);
  await espera('mesmo assim');
  await foto('5-palavras');
  await parar();
  await ate(9);
  await tocarNaPalavra('give');
  await espera('desistir');
  assert.equal(await pagina.evaluate(() => document.querySelector('video').paused), true, 'tocar na palavra pausa');
  await foto('6-palavra-tocando');
  await abrir(); await pedido(4); await espera('Quantas?'); await pedido(1); await espera('toda noite');
  await foto('7-pergunta');
  await pedido(2); await espera('Isso.'); await pedido(1); await espera('acertou 1 de 1');
  await abrir(); await pedido(3); await espera('O que você entendeu');
  await pagina.locator('.caixa input').fill('Nora vai de barco p 1 até o farol');
  await foto('8-contar');
  await pagina.keyboard.press('Enter'); await espera('Você contou que');
  await foto('9-contou');
  if (!toque) { await pagina.keyboard.press('Escape'); await espera('pedidos'); }
  await parar();
  await pagina.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 40000 });
  await espera(toque ? 'Toque aqui' : 'pedidos');
  await foto('10-fim');
  assert.deepEqual(erros, [], 'sem erro no console');
  await pagina.close();
}
await navegador.close();
console.table(medidas);
console.log('Tudo certo a 390, 844x390 e 1366, sem erro no console.');
