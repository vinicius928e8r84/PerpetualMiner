'use strict';

const fs = require('fs');
const { test, expect } = require('../fixtures');

const MB = 1024 * 1024;
const FOTOS = 4;
const MB_POR_FOTO = 1.5;
const COPIA_DE_UMA_FOTO_EM_MB = 2;
const FRASE = 'The ferry left without a single passenger.';
const OUTRA_FRASE = 'The orchard smelled of bruised apples.';
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const conteudoDaFoto = (preenchimento, tamanho) => Buffer.concat([PNG_1X1, Buffer.alloc(tamanho, preenchimento)]);
const fotosNoStatus = (page, status) => page.locator(`.foto-cartao[data-status="${status}"]`);
const fotoNaFila = (page, nome) => page.locator('.foto-cartao').filter({ hasText: nome });
const textosGuardados = async extensao => (await extensao.frases()).map(frase => frase.texto).sort();

async function abrirAPagina(page, extensao) {
  await extensao.gravarStorage({ geminiApiKey: 'chave-de-teste' });
  await page.goto(extensao.url('bookreader/bookreader.html'));
}

function imagensEnviadas(page) {
  const imagens = [];
  page.on('request', pedido => {
    if (!pedido.url().includes('generativelanguage')) return;
    const { data } = pedido.postDataJSON().contents[0].parts.find(parte => parte.inlineData).inlineData;
    imagens.push(data);
  });
  return imagens;
}

async function mbEmObjetosGrandes(page) {
  const sessao = await page.context().newCDPSession(page);
  const pedacos = [];
  sessao.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => pedacos.push(chunk));
  await sessao.send('HeapProfiler.collectGarbage');
  await sessao.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  await sessao.detach();
  const { snapshot, nodes } = JSON.parse(pedacos.join(''));
  const campos = snapshot.meta.node_fields;
  const tamanho = campos.indexOf('self_size');
  let bytes = 0;
  for (let no = 0; no < nodes.length; no += campos.length) {
    if (nodes[no + tamanho] >= MB) bytes += nodes[no + tamanho];
  }
  return Math.round(bytes / MB);
}

test('as fotos já lidas não ficam inteiras na memória da página', async ({ page, extensao, fakes }, info) => {
  fakes.gemini.responderFrases([FRASE]);
  await abrirAPagina(page, extensao);
  const antes = await mbEmObjetosGrandes(page);

  const caminhos = Array.from({ length: FOTOS }, (_, i) => info.outputPath(`foto-${i}.png`));
  caminhos.forEach((caminho, i) => fs.writeFileSync(caminho, conteudoDaFoto(i + 1, MB_POR_FOTO * MB)));
  await page.locator('#foto-arquivo').setInputFiles(caminhos);
  for (let i = 0; i < FOTOS; i += 1) await expect(fotoNaFila(page, `foto-${i}.png`)).toHaveAttribute('data-status', 'lida');

  await expect.poll(async () => await mbEmObjetosGrandes(page) - antes).toBeLessThan(COPIA_DE_UMA_FOTO_EM_MB);

  await page.getByRole('button', { name: 'Minerar 1 frase' }).click();
  await expect(page.locator('.veio-toast')).toBeVisible();
  expect(await textosGuardados(extensao)).toEqual([FRASE]);
});

test('a foto que falhou é relida inteira, e uma foto já lida pode ser escolhida e lida de novo', async ({ page, extensao, fakes }) => {
  const a = { name: 'a.png', mimeType: 'image/png', buffer: conteudoDaFoto(1, 64) };
  const b = { name: 'b.png', mimeType: 'image/png', buffer: conteudoDaFoto(2, 64) };
  const [emTextoA, emTextoB] = [a, b].map(({ buffer }) => buffer.toString('base64'));
  fakes.gemini.responderFrases([]);
  fakes.gemini.falhar();
  fakes.gemini.responderFrases([FRASE]);
  fakes.gemini.responderFrases([OUTRA_FRASE]);
  await abrirAPagina(page, extensao);
  const enviadas = imagensEnviadas(page);

  await page.locator('#foto-arquivo').setInputFiles([a, b]);
  await fotoNaFila(page, 'b.png').getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(fotosNoStatus(page, 'lida')).toHaveCount(2);

  await page.locator('#foto-arquivo').setInputFiles([a]);
  await expect(fotosNoStatus(page, 'lida')).toHaveCount(3);
  expect(enviadas).toEqual([emTextoA, emTextoB, emTextoB, emTextoA]);

  await page.getByRole('button', { name: 'Minerar 2 frases' }).click();
  await expect(page.locator('.veio-toast')).toHaveText('2 frases mineradas');
  expect(await textosGuardados(extensao)).toEqual([FRASE, OUTRA_FRASE].sort());
});
