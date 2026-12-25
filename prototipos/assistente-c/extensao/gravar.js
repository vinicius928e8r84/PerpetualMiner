'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { chromium } = require(path.resolve(process.env.PLAYWRIGHT || path.join(__dirname, '../../../e2e/node_modules/@playwright/test')));

const [extensao, saida] = process.argv.slice(2).map(p => path.resolve(p));
const PORTA = Number(process.env.PORTA || 8097);
const TAMANHO = { width: 1366, height: 768 };

function seguirOMouse() {
  addEventListener('DOMContentLoaded', () => {
    const m = document.createElement('div');
    m.style.cssText = 'position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px;border-radius:50%;background:#fff9;border:2px solid #000;pointer-events:none;left:-50px;top:0';
    addEventListener('mousemove', e => { document.documentElement.append(m); m.style.left = `${e.clientX}px`; m.style.top = `${e.clientY}px`; }, true);
  });
}

const medir = page => page.evaluate(() => {
  const v = document.querySelector('video').getBoundingClientRect();
  const area = seletor => [...document.querySelectorAll('*')].filter(e => e.shadowRoot).flatMap(e => [...e.shadowRoot.querySelectorAll(seletor)])
    .filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true })).reduce((s, e) => { const r = e.getBoundingClientRect(); return s + r.width * r.height; }, 0);
  const porcento = n => `${(100 * n / (v.width * v.height)).toFixed(1)}%`;
  return { prototipo: porcento(area('.botao, .folha')), botaoDeMinerarQueJaExiste: porcento(area('.pm-botao')) };
});

(async () => {
  fs.mkdirSync(saida, { recursive: true });
  const servidor = spawn('python3', [path.join(__dirname, '../servidor_de_exemplo.py'), String(PORTA)], { stdio: 'ignore' });
  const perfil = fs.mkdtempSync(path.join(saida, 'perfil-'));
  let contexto;
  try {
    contexto = await chromium.launchPersistentContext(perfil, {
      channel: 'chromium', viewport: TAMANHO, recordVideo: { dir: path.join(saida, 'bruto'), size: TAMANHO },
      args: [`--disable-extensions-except=${extensao}`, `--load-extension=${extensao}`, '--no-proxy-server'],
    });
    const local = `http://127.0.0.1:${PORTA}`;
    await contexto.route(url => /^https?:$/.test(url.protocol) && url.origin !== local, rota => rota.abort());
    const sw = contexto.serviceWorkers()[0] || await contexto.waitForEvent('serviceworker');
    const page = await contexto.newPage();
    const erros = [];
    const rotas = [];
    page.on('console', m => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
    page.on('pageerror', e => erros.push(String(e)));
    page.on('request', r => { if (r.method() === 'POST') rotas.push(new URL(r.url()).pathname); });
    await page.addInitScript(seguirOMouse);
    const foto = async nome => { await page.screenshot({ path: path.join(saida, `${nome}.png`) }); console.log(nome, JSON.stringify(await medir(page))); };
    const ir = async alvo => { const c = await alvo.boundingBox(); await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2, { steps: 15 }); await page.waitForTimeout(250); await page.mouse.down(); await page.mouse.up(); };
    const botao = nome => page.getByRole('button', { name: nome, exact: true });

    await page.goto(`${local}/extensao/player.html`);
    await page.bringToFront();
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('video').play());
    const inicio = Date.now();
    await page.waitForFunction(() => document.querySelector('video').currentTime > 3);
    await page.mouse.move(1000, 400, { steps: 10 });
    await ir(page.getByRole('button', { name: /^Minerar legenda/ }));
    await page.waitForTimeout(500);
    await foto('1-minerando');
    await page.mouse.move(300, 200, { steps: 10 });
    await page.waitForFunction(() => document.querySelector('video').currentTime > 12);
    await foto('2-durante');
    await page.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 40000 });
    await page.waitForTimeout(500);
    await foto('3-fim');
    await ir(botao('Ver o resumo'));
    await page.getByText('O que aconteceu', { exact: true }).waitFor();
    await page.waitForTimeout(2200);
    await foto('4-resumo');
    await ir(botao('Quero perguntas'));
    await page.waitForTimeout(400);
    await ir(botao('2 perguntas'));
    await page.getByText('1 de 2').waitFor();
    await page.waitForTimeout(700);
    await ir(page.locator('.opcao').first());
    await page.waitForTimeout(900);
    await foto('5-respondida');
    await ir(botao('Próxima'));
    await page.waitForTimeout(500);
    await ir(page.locator('.opcao').first());
    await page.waitForTimeout(500);
    await ir(botao('Terminar'));
    await page.waitForTimeout(900);
    await foto('6-placar');
    const { frases } = await sw.evaluate(() => chrome.storage.local.get('frases'));
    console.log('segundos:', (Date.now() - inicio) / 1000, 'Frase minerada de verdade:', JSON.stringify((frases || []).map(f => f.frase || f.texto || f)));
    console.log('erros no console:', JSON.stringify(erros), 'pedidos ao servidor:', rotas.join(' '));
    const bruto = await page.video().path();
    await contexto.close();
    contexto = null;
    console.log('vídeo:', bruto);
  } finally {
    await contexto?.close();
    servidor.kill();
    fs.rmSync(perfil, { recursive: true, force: true });
  }
})();
