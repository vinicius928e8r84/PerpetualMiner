'use strict';

const path = require('path');
const { chromium } = require(path.resolve(process.env.PLAYWRIGHT || path.join(__dirname, '../../e2e/node_modules/@playwright/test')));

const SAIDA = process.argv[2];
const ENDERECO = process.argv[3] || `file://${path.join(__dirname, 'index.html')}`;

const cobertura = page => page.evaluate(() => {
  const v = document.querySelector('video').getBoundingClientRect();
  const raiz = document.querySelector('pm-fim-do-video')?.shadowRoot;
  const pecas = raiz ? [...raiz.querySelectorAll('.botao, .folha')].filter(e => !e.hidden) : [];
  const area = pecas.reduce((soma, e) => {
    const r = e.getBoundingClientRect();
    return soma + Math.max(0, Math.min(r.right, v.right) - Math.max(r.left, v.left)) * Math.max(0, Math.min(r.bottom, v.bottom) - Math.max(r.top, v.top));
  }, 0);
  const controles = raiz ? [...raiz.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.disabled).map(b => b.getAttribute('aria-label') || b.textContent) : [];
  const meio = raiz?.querySelector('.meio');
  return { coberto: `${(100 * area / (v.width * v.height)).toFixed(1)}%`, controles, rola: Boolean(meio && meio.scrollHeight > meio.clientHeight), vazaDeLado: document.documentElement.scrollWidth > innerWidth };
});

async function percorrer(navegador, nome, opcoes, modo, quantas) {
  const contexto = await navegador.newContext(opcoes);
  const page = await contexto.newPage();
  const erros = [];
  page.on('console', m => { if (['error', 'warning'].includes(m.type())) erros.push(m.text()); });
  page.on('pageerror', e => erros.push(String(e)));
  page.on('requestfailed', r => erros.push(`${r.url()} ${r.failure().errorText}`));
  const rotas = [];
  page.on('request', r => { if (r.method() === 'POST') rotas.push(new URL(r.url()).pathname); });
  let passos = 0;
  const exigir = (certo, oQue) => { if (!certo) { process.exitCode = 1; console.log(`FALHOU ${nome}: ${oQue}`); } };
  const agir = async (nomeDoBotao, tecla) => {
    passos += 1;
    if (modo === 'teclado') await page.keyboard.press(tecla);
    else { const b = page.getByRole('button', { name: nomeDoBotao, exact: true }); await (modo === 'toque' ? b.tap() : b.click()); }
  };
  const foto = async parte => { await page.waitForTimeout(250); await page.screenshot({ path: path.join(SAIDA, `${nome}-${parte}.png`) }); const medida = await cobertura(page); console.log(nome, parte, passos, JSON.stringify(medida)); return medida; };

  await page.goto(ENDERECO);
  if (modo === 'teclado') { await page.keyboard.press('Tab'); await page.keyboard.press('Space'); } else await page.evaluate(() => document.querySelector('video').play());
  await page.waitForFunction(() => document.querySelector('video').currentTime > 5);
  exigir((await foto('1-durante')).controles.length === 0, 'nada novo durante o vídeo');
  await page.waitForFunction(() => document.querySelector('video').ended, null, { timeout: 40000 });
  exigir((await foto('2-fim')).controles.join() === 'Ver o resumo', 'um botão só no fim, e nada aberto');
  await agir('Ver o resumo', 'Enter');
  await page.getByText('O que aconteceu', { exact: true }).waitFor();
  await foto('3-resumo');
  await agir('Quero perguntas', 'Enter');
  await foto('4-quantas');
  await agir(`${quantas} perguntas`, String(quantas));
  await page.getByText(`1 de ${quantas}`).waitFor();
  await foto('5-pergunta');
  if (modo === 'teclado') await page.keyboard.press('1'); else await page.locator('.opcao').first().click();
  await foto('6-respondida');
  for (let i = 1; i < quantas; i += 1) {
    await agir('Próxima', 'Enter');
    if (modo === 'teclado') await page.keyboard.press('2'); else await page.locator('.opcao').nth(1).click();
  }
  await agir('Terminar', 'Enter');
  await foto('7-placar');
  await agir('Voltar ao resumo', 'Enter');
  await agir('Fechar', 'Escape');
  await foto('8-fechada');
  await page.evaluate(() => { document.querySelector('video').currentTime = 0; return document.querySelector('video').play(); });
  await page.waitForTimeout(300);
  exigir((await foto('9-de-novo')).controles.length === 0, 'tudo some quando o vídeo volta a tocar');
  exigir(erros.length === 0, 'console sem erro');
  console.log(nome, 'erros no console:', JSON.stringify(erros), 'pedidos ao servidor:', rotas.join(' ') || 'nenhum');
  await contexto.close();
}

(async () => {
  const navegador = await chromium.launch({ channel: 'chromium' });
  await Promise.all([
    percorrer(navegador, '390-toque', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'toque', 2),
    percorrer(navegador, '844-deitado', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, 'toque', 6),
    percorrer(navegador, '1366-teclado', { viewport: { width: 1366, height: 768 } }, 'teclado', 2),
    percorrer(navegador, '1366-mouse', { viewport: { width: 1366, height: 768 } }, 'mouse', 4),
  ]);
  await navegador.close();
})();
