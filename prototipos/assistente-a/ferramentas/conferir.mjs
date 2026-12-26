import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { servir } from './servidor-de-exemplo.mjs';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const PASTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOTOS = process.argv[2];
const servidor = await servir(0);
const ORIGENS = { arquivo: pathToFileURL(path.join(PASTA, 'index.html')).href, servidor: `http://127.0.0.1:${servidor.address().port}/` };
const TELAS = { 844: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 390: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 1366: { viewport: { width: 1366, height: 768 } } };

const coberto = pagina => pagina.evaluate(() => {
  const v = document.getElementById('video').getBoundingClientRect(), s = document.getElementById('pm-assistente').shadowRoot;
  const area = [...s.querySelectorAll('.abrir span, .chat')].reduce((soma, e) => {
    const r = e.getBoundingClientRect();
    return soma + Math.max(0, Math.min(r.right, v.right) - Math.max(r.left, v.left)) * Math.max(0, Math.min(r.bottom, v.bottom) - Math.max(r.top, v.top));
  }, 0);
  return Number((100 * area / (v.width * v.height)).toFixed(1));
});
const irPara = (pagina, t) => pagina.evaluate(async alvo => {
  const v = document.getElementById('video');
  v.pause();
  await new Promise(r => { v.addEventListener('seeked', () => setTimeout(r, 60), { once: true }); v.currentTime = alvo; });
}, t);
const pausado = pagina => pagina.evaluate(() => document.getElementById('video').paused);

const navegador = await chromium.launch({ channel: 'chromium' });
const medidas = [];
for (const [origem, url] of Object.entries(ORIGENS)) for (const [largura, tela] of Object.entries(TELAS)) {
  const contexto = await navegador.newContext(tela), pagina = await contexto.newPage(), erros = [], rotas = [];
  pagina.on('console', m => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
  pagina.on('pageerror', e => erros.push(String(e)));
  pagina.on('request', r => { if (r.method() === 'POST') rotas.push(new URL(r.url()).pathname); });
  const foto = nome => (FOTOS ? pagina.screenshot({ path: path.join(FOTOS, `${origem}-${largura}-${nome}.png`) }) : null);
  const acionar = alvo => (tela.hasTouch ? alvo.tap() : alvo.click());
  const chat = pagina.getByRole('dialog'), resposta = pagina.locator('.resposta'), abrir = pagina.getByRole('button', { name: /Perguntar sobre/ });
  const pedido = nome => chat.getByRole('button', { name: nome, exact: true });
  const respondeu = async texto => { await resposta.getByText(texto).first().waitFor({ timeout: 4000 }); };
  const escrever = async texto => { await chat.getByRole('textbox').fill(texto); await chat.getByRole('textbox').press('Enter'); };
  await pagina.goto(url);
  await pagina.waitForFunction(() => document.getElementById('video').readyState >= 2);
  const m = { origem, largura, parado: await coberto(pagina) };

  await acionar(abrir);
  await foto('0-inicio');
  await acionar(pedido('Sobre o que é o vídeo?'));
  await respondeu('A Nina cuida sozinha');
  await acionar(pedido('Fechar e voltar ao vídeo'));
  await chat.waitFor({ state: 'hidden' });

  await irPara(pagina, 18.8);
  await foto('1-parado');
  await acionar(pagina.getByRole('button', { name: 'Tocar', exact: true }));
  await pagina.waitForFunction(() => document.getElementById('video').currentTime > 19);
  await acionar(abrir);
  assert.equal(await pausado(pagina), true);
  m.abertoSemResposta = await coberto(pagina);
  await foto('2-aberto');
  await acionar(pedido('Explicar a Frase'));
  await respondeu('se apaga de vez');
  assert.equal(await pagina.evaluate(() => document.getElementById('pm-assistente').shadowRoot.activeElement?.tagName), 'DIV');
  m.comResposta = await coberto(pagina);
  m.legendaCoberta = await pagina.evaluate(() => {
    const a = document.getElementById('legenda').getBoundingClientRect(), b = document.getElementById('pm-assistente').shadowRoot.querySelector('.chat').getBoundingClientRect();
    return Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
  });
  await foto('3-frase');
  await acionar(pedido('O que quer dizer flickers'));
  await respondeu('pisca, falhando');
  await foto('4-palavra');
  await acionar(pedido('Palavras difíceis'));
  await respondeu('praia, terra firme');
  m.comPalavras = await coberto(pagina);
  await foto('5-palavras');
  await acionar(pedido('Fechar e voltar ao vídeo'));
  await pagina.waitForFunction(() => !document.getElementById('video').paused);
  m.fechado = await coberto(pagina);

  await irPara(pagina, 43);
  await acionar(abrir);
  await acionar(pedido('Me faça perguntas'));
  await acionar(pedido('3'));
  await foto('6-pergunta');
  m.comPergunta = await coberto(pagina);
  await acionar(pedido('Cai no mar'));
  await respondeu('Era “Pisca e se apaga”');
  await acionar(pedido('Próxima'));
  await acionar(pedido('Sobe com uma lanterna'));
  await acionar(pedido('Próxima'));
  await acionar(pedido('Chega à praia'));
  await acionar(pedido('Ver o resultado'));
  await respondeu('Você acertou 2 de 3.');
  await foto('7-resultado');
  await acionar(chat.getByRole('button', { name: /^Rever/ }));
  await pagina.waitForFunction(() => { const v = document.getElementById('video'); return !v.paused && v.currentTime > 16.5 && v.currentTime < 20; });
  await chat.waitFor({ state: 'hidden' });

  await irPara(pagina, 43);
  await acionar(abrir);
  await acionar(pedido('Contar o que vi'));
  await escrever('A Nina cuida do farol e a luz apagou');
  await respondeu('Faltou dizer que um barco vai na direção das pedras');
  await foto('8-contar');
  await irPara(pagina, 40);
  await escrever('guarda essa frase');
  await respondeu('Frase guardada neste navegador.');
  await escrever('explica em inglês');
  await respondeu('inglês simples');
  await escrever('qual a capital da França?');
  await respondeu('não há resposta de exemplo');
  await escrever('me faz uma pergunta');
  await chat.getByText('1 de 1').waitFor();
  await pagina.keyboard.press('Escape');
  await chat.waitFor({ state: 'hidden' });

  await irPara(pagina, 24);
  await pagina.keyboard.press('Alt+a');
  await pagina.keyboard.press('Enter');
  await respondeu('She takes a small light');
  await pagina.keyboard.press('Escape');
  await chat.waitFor({ state: 'hidden' });
  await pagina.keyboard.press('Enter');
  await chat.waitFor();
  await pagina.keyboard.press('Shift+Tab');
  await pagina.keyboard.press('Shift+Tab');
  await pagina.keyboard.press('ArrowRight');
  await pagina.keyboard.press('Enter');
  await respondeu('pega depressa');
  await pagina.keyboard.press('Alt+a');
  await chat.waitFor({ state: 'hidden' });

  assert.deepEqual(erros, []);
  assert.deepEqual([...new Set(rotas)].sort(), origem === 'servidor' ? ['/assistente', '/contexto', '/palavras'] : []);
  assert.equal(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  medidas.push(m);
  await contexto.close();
}
await navegador.close();
servidor.close();
console.table(medidas);
