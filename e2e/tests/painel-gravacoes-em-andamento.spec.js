'use strict';

const { test, expect } = require('../fixtures');

const T0 = 1_700_000_000_000;
const HOJE = new Date().toLocaleDateString('pt-BR');
const NOVA = 'A new line was mined meanwhile.';
const PALAVRAS = [['keeper', 2], ['counted', 4], ['wave', 6], ['number', 8], ['harbour', 18]];
const MARCAS = PALAVRAS.map(([palavra, indice]) => `${palavra}@${indice}`);
const PAUSAS_MS = { 1: [50], 500: [50, 100, 150, 200, 300], 5000: [50] };
const QUANTAS = [1, 500, 5000];

const muitas = n => Array.from({ length: n }, (_, i) => ({
  id: T0 + n - i, texto: `The keeper counted wave number ${n - i} near the old harbour.`, data: HOJE, streaming: 'netflix', idioma: 'Inglês',
}));

const cartao = (page, id) => page.locator(`#frases-lista .veio-frase[data-id="${id}"]`);
const palavra = (page, id, nome) => cartao(page, id).getByRole('button', { name: nome, exact: true });
const gravada = async (extensao, id) => (await extensao.frases()).find(f => f.id === id);

const trancar = (page, nome) => page.evaluate(chave => {
  window.trancas ??= {};
  navigator.locks.request('pm-historico', () => new Promise(soltar => { window.trancas[chave] = soltar; }));
}, nome);
const soltar = (page, nome) => page.evaluate(chave => window.trancas[chave](), nome);
const naFila = page => page.evaluate(async () => (await navigator.locks.query()).pending.length);
const trancasEmUso = page => page.evaluate(async () => {
  const { held, pending } = await navigator.locks.query();
  return held.length + pending.length;
});
const contarAvisos = page => page.evaluate(() => {
  window.avisos = 0;
  chrome.storage.onChanged.addListener((mudancas, area) => { if (area === 'local' && mudancas.frases) window.avisos += 1; });
});
const avisos = page => page.evaluate(() => window.avisos);

async function abrir(page, extensao, frases) {
  await extensao.gravarStorage({ frases });
  await page.goto(extensao.url('painel.html#frases'));
  await expect(page.locator('#frases-lista .veio-frase').first()).toBeVisible();
}

async function abrirComConta(page, extensao, fakes, frases) {
  await extensao.semearSessao({ uid: 'uid-gravacoes' });
  fakes.google.gravarFrases('uid-gravacoes', frases);
  await extensao.gravarStorage({ pm_migrated: 'uid-gravacoes' });
  await abrir(page, extensao, frases);
  await expect(page.locator('#shell-chip')).toContainText('Sincronizado');
}

async function marcarAsCincoSeguidas(page, id, pausa) {
  await cartao(page, id).scrollIntoViewIfNeeded();
  const alvos = [];
  for (const [nome] of PALAVRAS) alvos.push(await palavra(page, id, nome).boundingBox());
  for (const { x, y, width, height } of alvos) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(pausa);
  }
}

for (const n of QUANTAS) {
  test(`${n} Frases, sem conta: o aviso da primeira palavra chega com a segunda na fila, e a terceira não apaga a segunda`, async ({ page, extensao }) => {
    const id = T0 + n;
    await abrir(page, extensao, muitas(n));
    await contarAvisos(page);
    await trancar(page, 'antes da primeira');
    await palavra(page, id, 'keeper').click();
    await expect.poll(() => naFila(page)).toBe(1);
    await trancar(page, 'antes da segunda');
    await palavra(page, id, 'counted').click();
    await expect.poll(() => naFila(page)).toBe(3);

    await soltar(page, 'antes da primeira');
    await expect.poll(() => avisos(page)).toBe(1);
    expect((await gravada(extensao, id)).keywords).toEqual(['keeper@2']);
    await palavra(page, id, 'wave').click();
    await soltar(page, 'antes da segunda');

    await expect.poll(() => avisos(page)).toBe(3);
    expect((await gravada(extensao, id)).keywords).toEqual(['keeper@2', 'counted@4', 'wave@6']);
    for (const nome of ['keeper', 'counted', 'wave']) {
      await expect(palavra(page, id, nome)).toHaveAttribute('aria-pressed', 'true');
    }
  });

  test(`${n} Frases, com conta: apagar enquanto chega uma Frase não devolve a apagada à lista`, async ({ page, extensao, fakes }) => {
    const id = T0 + n;
    await abrirComConta(page, extensao, fakes, muitas(n));
    await contarAvisos(page);
    await trancar(page, 'antes da minerada');
    const minerada = page.evaluate(texto => chrome.runtime.sendMessage({ type: 'MINERAR', texto, origem: 'manual', idioma: 'Inglês' }), NOVA);
    await expect.poll(() => naFila(page)).toBe(1);
    await cartao(page, id).getByRole('button', { name: 'Apagar frase', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Apagar frase' }).click();
    await expect.poll(() => naFila(page)).toBe(2);

    await soltar(page, 'antes da minerada');
    expect((await minerada).ok).toBe(true);
    await expect.poll(() => avisos(page)).toBe(2);
    await expect.poll(() => trancasEmUso(page)).toBe(0);
    await expect(page.locator('#frases-lista .veio-frase').filter({ hasText: NOVA })).toHaveCount(1);
    await expect(cartao(page, id)).toHaveCount(0);
    expect((await extensao.frases()).length).toBe(n);
    expect(await gravada(extensao, id)).toBeUndefined();
  });

  test(`${n} Frases, sem conta: marcar cinco palavras seguidas guarda as cinco`, async ({ page, extensao }) => {
    await abrir(page, extensao, muitas(n));
    const pausas = PAUSAS_MS[n];
    for (const [i, pausa] of pausas.entries()) {
      await marcarAsCincoSeguidas(page, T0 + n - i, pausa);
      await expect.poll(() => trancasEmUso(page)).toBe(0);
    }
    const esperadas = pausas.map(pausa => [`${pausa} ms`, MARCAS]);
    expect((await extensao.frases()).slice(0, pausas.length).map((f, i) => [`${pausas[i]} ms`, f.keywords])).toEqual(esperadas);
  });
}

test('duas abas, sem conta: a palavra marcada na outra aba vale na hora, enquanto esta grava outra Frase', async ({ page, extensao, context }) => {
  const [desta, daOutra] = [T0 + 2, T0 + 1];
  await abrir(page, extensao, muitas(2));
  const outraAba = await context.newPage();
  await outraAba.goto(extensao.url('painel.html#frases'));
  await expect(cartao(outraAba, daOutra)).toBeVisible();
  await contarAvisos(page);

  await trancar(page, 'antes da outra aba');
  await palavra(outraAba, daOutra, 'keeper').click();
  await expect.poll(() => naFila(page)).toBe(1);
  await trancar(page, 'antes desta aba');
  await palavra(page, desta, 'wave').click();
  await expect.poll(() => naFila(page)).toBe(3);
  await soltar(page, 'antes da outra aba');
  await expect.poll(() => avisos(page)).toBe(1);
  await expect(palavra(page, daOutra, 'keeper')).toHaveAttribute('aria-pressed', 'true');
  await expect(palavra(page, desta, 'wave')).toHaveAttribute('aria-pressed', 'true');
  await palavra(page, daOutra, 'counted').click();
  await soltar(page, 'antes desta aba');

  await expect.poll(() => avisos(page)).toBe(3);
  expect((await gravada(extensao, daOutra)).keywords).toEqual(['keeper@2', 'counted@4']);
  expect((await gravada(extensao, desta)).keywords).toEqual(['wave@6']);
});
