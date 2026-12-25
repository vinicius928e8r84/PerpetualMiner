'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinalEm } = require('../estado-final');

const FRASES_GUARDADAS = 10_000;
const IFRAMES = 8;
const GRAVACOES = 3;
const MAIOR_PAUSA_ACEITA_MS = 50;
const LEGENDA = 'The quiet harbor woke before the gulls did.';
const ALT_E = { type: 'keyboard', button: null, code: 'KeyE', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+E' };

const botaoDeMinerar = pagina => pagina.locator('perpetualminer-overlay .pm-botao');

const historicoDe = quantas => Array.from({ length: quantas }, (_, i) => ({
  id: i + 1,
  texto: `The harbor number ${i} woke before the gulls did, and nobody on the pier noticed.`,
  data: '18/09/2026', streaming: 'youtube', idioma: 'Inglês', keywords: ['harbor@1'], autoKeyword: true,
  contexto: { fonte: 'youtube', titulo: `Um vídeo de teste com um título comum ${i}`, detalhe: 'Canal de teste' },
}));

const abrirIframes = (page, quantos) => page.evaluate(n => Promise.all(Array.from({ length: n }, () => new Promise(pronto => {
  const quadro = document.createElement('iframe');
  quadro.onload = pronto;
  quadro.src = '/player-sem-legenda.html';
  document.body.append(quadro);
}))), quantos);

const medirAMaiorPausa = page => page.evaluate(() => {
  let anterior = performance.now();
  const canal = new MessageChannel();
  canal.port1.onmessage = () => {
    const agora = performance.now();
    globalThis.maiorPausa = Math.max(globalThis.maiorPausa, agora - anterior);
    anterior = agora;
    canal.port2.postMessage(0);
  };
  globalThis.maiorPausa = 0;
  canal.port2.postMessage(0);
});

const gravarUmaFrase = extensao => extensao.serviceWorker.evaluate(async () => {
  const { frases } = await chrome.storage.local.get({ frases: [] });
  await chrome.storage.local.set({ frases: [{ ...frases[0], id: frases.length + 1 }, ...frases] });
});

async function pausaDeUmaGravacao(page, extensao) {
  await page.waitForTimeout(200);
  await page.evaluate(() => { globalThis.maiorPausa = 0; });
  await gravarUmaFrase(extensao);
  await page.waitForTimeout(600);
  return page.evaluate(async () => {
    await new Promise(pronto => setTimeout(pronto, 50));
    return Math.round(globalThis.maiorPausa);
  });
}

const mediana = numeros => [...numeros].sort((a, b) => a - b)[Math.floor(numeros.length / 2)];

test('com 10.000 Frases e 8 iframes, gravar mais uma não trava a página, e o Alt+S continua minerando', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ frases: historicoDe(FRASES_GUARDADAS) });
  await page.goto(paginas.url('player.html'));
  await expect(botaoDeMinerar(page)).toBeVisible();
  await abrirIframes(page, IFRAMES);
  await page.waitForTimeout(1000);
  await medirAMaiorPausa(page);

  const pausas = [];
  for (let i = 0; i < GRAVACOES; i += 1) pausas.push(await pausaDeUmaGravacao(page, extensao));
  expect(mediana(pausas), `a maior pausa de cada gravação, em ms: ${pausas.join(', ')}`).toBeLessThan(MAIOR_PAUSA_ACEITA_MS);

  await page.keyboard.press('Alt+KeyS');
  await estadoFinalEm('as Frases do Histórico', async () => {
    const frases = await extensao.frases();
    return { quantas: frases.length, ultima: frases[0].texto };
  }, { quantas: FRASES_GUARDADAS + GRAVACOES + 1, ultima: LEGENDA });
});

test('trocar o atalho com a página aberta vale na hora, também dentro do iframe', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoDeMinerar(page)).toBeVisible();
  await abrirIframes(page, 1);
  await expect(botaoDeMinerar(page.frameLocator('iframe'))).toBeVisible();

  await extensao.gravarStorage({ pm_atalho_legenda: ALT_E });
  await expect(botaoDeMinerar(page)).toHaveAccessibleName('Minerar legenda (Alt+E)');
  await expect(botaoDeMinerar(page.frameLocator('iframe'))).toHaveAccessibleName('Minerar legenda (Alt+E)');

  await page.keyboard.press('Alt+KeyE');
  await estadoFinalEm('as Frases do Histórico', async () => (await extensao.frases()).map(frase => frase.texto), [LEGENDA]);
});

test('com o service worker dormindo, trocar o atalho também chega à página aberta', async ({ page, context, paginas, extensao }) => {
  await page.goto(paginas.url('player.html'));
  await expect(botaoDeMinerar(page)).toBeVisible();
  const painel = await context.newPage();
  await painel.goto(extensao.url('painel.html'));

  const cdp = await context.newCDPSession(painel);
  await cdp.send('ServiceWorker.enable');
  const dormiu = extensao.serviceWorker.waitForEvent('close');
  await cdp.send('ServiceWorker.stopAllWorkers');
  await dormiu;
  await painel.evaluate(atalho => chrome.storage.local.set({ pm_atalho_legenda: atalho }), ALT_E);

  await expect(botaoDeMinerar(page)).toHaveAccessibleName('Minerar legenda (Alt+E)');
  await page.bringToFront();
  await page.keyboard.press('Alt+KeyE');
  await estadoFinalEm('as Frases do Histórico',
    () => painel.evaluate(async () => (await chrome.storage.local.get({ frases: [] })).frases.map(frase => frase.texto)), [LEGENDA]);
});
