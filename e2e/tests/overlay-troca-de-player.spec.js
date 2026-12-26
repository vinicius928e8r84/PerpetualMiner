'use strict';

const { test, expect, botaoFlutuante } = require('../fixtures');

const TROCAS = 5;
const LARGURA_DO_BOTAO = 46;

async function contarPedidosDaExtensao(page) {
  const cdp = await page.context().newCDPSession(page);
  const pedidos = [];
  cdp.on('Network.requestWillBeSent', ({ request }) => {
    if (request.url.startsWith('chrome-extension://')) pedidos.push(new URL(request.url).pathname);
  });
  await cdp.send('Network.enable');
  return pedidos;
}

const vigiarALarguraDoBotao = page => page.evaluate(() => {
  const host = document.querySelector('perpetualminer-overlay');
  const botao = host.shadowRoot.querySelector('.pm-botao');
  globalThis.larguras = new Set();
  const olhar = () => {
    if (host.isConnected) globalThis.larguras.add(Math.round(botao.getBoundingClientRect().width));
    requestAnimationFrame(olhar);
  };
  olhar();
});

const trocarOPlayer = page => page.evaluate(async () => {
  const host = document.querySelector('perpetualminer-overlay');
  const velho = document.querySelector('.player');
  const novo = velho.cloneNode(true);
  novo.querySelector('perpetualminer-overlay')?.remove();
  velho.replaceWith(novo);
  const quadro = () => new Promise(requestAnimationFrame);
  while (host.parentNode !== novo) await quadro();
  for (let i = 0; i < 30; i += 1) await quadro();
});

// Exceção de teste: sem-estado-guardado
test('issue #1314: o site que troca o player não faz o overlay carregar os estilos de novo nem aparecer sem eles', async ({ page, paginas }) => {
  const pedidos = await contarPedidosDaExtensao(page);
  await page.goto(paginas.url('player.html'));
  await expect(botaoFlutuante(page)).toBeVisible();
  await expect.poll(() => pedidos.filter(caminho => caminho.endsWith('.woff2')).length).toBe(4);
  const naMontagem = pedidos.length;
  await vigiarALarguraDoBotao(page);

  for (let i = 0; i < TROCAS; i += 1) await trocarOPlayer(page);

  expect({
    pedidosNasTrocas: pedidos.slice(naMontagem),
    largurasDoBotao: await page.evaluate(() => [...globalThis.larguras]),
  }).toEqual({ pedidosNasTrocas: [], largurasDoBotao: [LARGURA_DO_BOTAO] });
});

// Exceção de teste: sem-estado-guardado
test('no site que proíbe estilo e conexão de fora, o botão aparece com o estilo dele', async ({ page, paginas }) => {
  await page.route(paginas.url('player.html'), async rota => {
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, headers: { ...resposta.headers(), 'content-security-policy': "default-src 'none'" } });
  });
  await page.goto(paginas.url('player.html'));

  await expect(botaoFlutuante(page)).toBeVisible();
  await expect(botaoFlutuante(page)).toHaveCSS('border-radius', '50%');
  await expect(botaoFlutuante(page)).toHaveCSS('width', `${LARGURA_DO_BOTAO}px`);
});
