import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const prototipo = path.dirname(aqui), raiz = path.resolve(aqui, '../../..');
const exigir = createRequire(import.meta.url);
const { chromium } = createRequire(path.join(raiz, 'e2e/package.json'))('@playwright/test');
const { arquivosDoPacote } = exigir(path.join(raiz, 'scripts/arquivos-do-pacote.js'));
const Gravadas = exigir('../gravadas.js');
if (!process.argv[2]) throw new Error('uso: node gravar.mjs <pasta de rascunho>');
mkdirSync(process.argv[2], { recursive: true });
const rascunho = mkdtempSync(path.join(path.resolve(process.argv[2]), 'extensao-'));

const copia = path.join(rascunho, 'copia');
const copiar = (de, para) => { mkdirSync(path.dirname(path.join(copia, para)), { recursive: true }); copyFileSync(de, path.join(copia, para)); };
for (const arquivo of new Set([...arquivosDoPacote(raiz), 'manifest.json'])) copiar(path.join(raiz, arquivo), arquivo);
for (const nome of ['gravadas.js', 'na-pausa.js', 'na-pausa.css']) copiar(path.join(prototipo, nome), `na-pausa/${nome}`);
copiar(path.join(aqui, 'ligar.js'), 'na-pausa/ligar.js');
const manifesto = JSON.parse(readFileSync(path.join(copia, 'manifest.json'), 'utf8'));
manifesto.content_scripts[0].js.push('na-pausa/gravadas.js', 'na-pausa/na-pausa.js', 'na-pausa/ligar.js');
manifesto.web_accessible_resources[0].resources.push('na-pausa/na-pausa.css');
writeFileSync(path.join(copia, 'manifest.json'), JSON.stringify(manifesto, null, 2));

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.webm': 'video/webm', '.mp4': 'video/mp4' };
const pedidos = [];
const servidor = http.createServer(async (pedido, resposta) => {
  const rota = new URL(pedido.url, 'http://x').pathname;
  if (pedido.method === 'POST') {
    let corpo = '';
    for await (const parte of pedido) corpo += parte;
    pedidos.push(rota);
    resposta.writeHead(200, { 'Content-Type': 'application/json' });
    resposta.end(JSON.stringify(Gravadas.responder(rota, JSON.parse(corpo))));
    return;
  }
  const arquivo = { '/': 'index.html', '/gravadas.js': 'gravadas.js', '/player.js': 'player.js', '/na-pausa.js': 'na-pausa.js', '/video/farol.webm': 'video/farol.webm', '/video/farol.mp4': 'video/farol.mp4' }[rota];
  if (!arquivo) { resposta.writeHead(404); resposta.end(); return; }
  let dados = readFileSync(path.join(prototipo, arquivo));
  if (rota === '/') dados = Buffer.from(dados.toString().replace('<html ', '<html data-sem-assistente="sim" '));
  const faixa = /bytes=(\d+)-(\d*)/.exec(pedido.headers.range || '');
  const de = faixa ? +faixa[1] : 0, ate = faixa?.[2] ? +faixa[2] : dados.length - 1;
  resposta.writeHead(faixa ? 206 : 200, { 'Content-Type': TIPOS[path.extname(arquivo)], 'Accept-Ranges': 'bytes', 'Content-Length': ate - de + 1, ...(faixa && { 'Content-Range': `bytes ${de}-${ate}/${dados.length}` }) });
  resposta.end(dados.subarray(de, ate + 1));
});
await new Promise(pronto => servidor.listen(0, '127.0.0.1', pronto));
const origem = `http://127.0.0.1:${servidor.address().port}`;

const tela = { width: 1280, height: 720 };
const contexto = await chromium.launchPersistentContext(path.join(rascunho, 'perfil'), {
  channel: 'chromium', headless: true, viewport: tela, recordVideo: { dir: rascunho, size: tela },
  args: [`--disable-extensions-except=${copia}`, `--load-extension=${copia}`, '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
});
const trabalhador = contexto.serviceWorkers()[0] || await contexto.waitForEvent('serviceworker');
const pagina = await contexto.newPage();
const comeco = Date.now(), erros = [];
pagina.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
pagina.on('pageerror', e => erros.push(String(e)));
await pagina.goto(origem);
await pagina.bringToFront();
await pagina.evaluate(() => {
  const aviso = Object.assign(document.createElement('div'), { id: 'aviso-da-gravacao' });
  aviso.style.cssText = 'position:fixed;top:18px;left:18px;padding:6px 12px;border-radius:8px;background:#fff;color:#111;font:700 18px system-ui;opacity:0;transition:opacity .15s;z-index:9';
  document.body.append(aviso);
});
const avisar = texto => pagina.evaluate(texto => { const a = document.querySelector('#aviso-da-gravacao'); a.textContent = texto; a.style.opacity = 1; setTimeout(() => { a.style.opacity = 0; }, 1300); }, texto);
const tecla = async (qual, nome) => { await avisar(`tecla ${nome || qual}`); await pagina.keyboard.press(qual); };
const caixa = pagina.locator('#pm-na-pausa .caixa');
const espera = texto => caixa.filter({ hasText: texto }).waitFor({ timeout: 5000 });
const ate = t => pagina.waitForFunction(t => document.querySelector('video').currentTime > t, t);
const tocar = async palavra => {
  const p = await pagina.evaluate(palavra => {
    const no = document.querySelector('.caption-text').firstChild, r = document.createRange(), i = no.data.indexOf(palavra);
    r.setStart(no, i); r.setEnd(no, i + palavra.length);
    const a = r.getBoundingClientRect();
    return { x: a.left + a.width / 2, y: a.top + a.height / 2 };
  }, palavra);
  await avisar(`clique em “${palavra}”`);
  await pagina.mouse.click(p.x, p.y);
};
const medidas = [];
const medir = async passo => {
  const coberto = await pagina.evaluate(() => {
    const v = document.querySelector('video').getBoundingClientRect(), c = document.querySelector('#pm-na-pausa').shadowRoot.querySelector('.caixa').getBoundingClientRect();
    return 100 * c.width * c.height / (v.width * v.height);
  });
  medidas.push({ passo, coberto: `${coberto.toFixed(1)}%` });
  await pagina.screenshot({ path: path.join(rascunho, `${passo}.png`) });
};
await pagina.locator('#pm-na-pausa').waitFor({ state: 'attached' });
await espera('pedidos');
await medir('antes');
const corte = (Date.now() - comeco) / 1000;
await tecla('Space', 'espaço');
await ate(5); await medir('tocando');
await tecla('Space', 'espaço'); await espera('mesmo assim'); await medir('frase'); await pagina.waitForTimeout(3000);
await tocar('rowed'); await espera('Remou'); await medir('palavra'); await pagina.waitForTimeout(2000);
await tecla('p', 'P'); await espera('Do que se trata'); await medir('pedidos'); await pagina.waitForTimeout(1700);
await tecla('1'); await espera('Nora mora'); await pagina.waitForTimeout(2200);
await tecla('Space', 'espaço');
await ate(13.4);
await tocar('crept'); await espera('mansinho'); await pagina.waitForTimeout(2200);
await avisar('Alt+S: minerar continua igual');
await pagina.keyboard.press('Alt+s');
let frases = [];
for (let i = 0; i < 30 && !frases.length; i++) {
  await pagina.waitForTimeout(100);
  frases = await trabalhador.evaluate(async () => (await chrome.storage.local.get('frases')).frases || []);
}
assert.match(JSON.stringify(frases), /faint glow crept/, 'a mineração de verdade guardou a Frase');
await pagina.waitForTimeout(2200);
await medir('minerada');
const duracao = (Date.now() - comeco) / 1000 - corte;
assert.deepEqual(erros, []);
assert.ok(pedidos.includes('/assistente') && pedidos.includes('/contexto') && pedidos.includes('/palavras'));
const gravado = pagina.video();
await pagina.close();
const bruto = await gravado.path();
await contexto.close();
servidor.close();
execFileSync('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0, corte - .3)), '-i', bruto, '-t', String(Math.min(30, duracao)), '-an', '-c:v', 'libx264', '-crf', '24', '-threads', '2', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(aqui, 'na-extensao.mp4')]);
console.table(medidas);
console.log({ versaoDaExtensao: manifesto.version, pedidos, frasesGuardadas: frases.length, segundos: duracao, rascunho, arquivos: readdirSync(aqui) });
