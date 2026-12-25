'use strict';

const fs = require('fs');
const { test, expect } = require('../fixtures');

const FRASE_DA_PRIMEIRA = 'The ferry left without a single passenger.';
const FRASE_DA_SEGUNDA = 'The orchard smelled of bruised apples.';
const NAO_ABRIU = 'Não deu para abrir esse arquivo. Confira no computador e escolha de novo.';
const NAO_E_FOTO = 'Esse arquivo não é uma foto';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const fotoNaFila = (page, nome) => page.getByRole('list', { name: 'Fotos' }).getByRole('listitem').filter({ hasText: nome });

async function escolherSemEntregar(page, caminhos) {
  await page.evaluate(() => {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.multiple = true;
    entrada.id = 'arquivos-do-disco';
    document.body.append(entrada);
  });
  await page.locator('#arquivos-do-disco').setInputFiles(caminhos);
}

const soltarNaPagina = page => page.evaluate(() => {
  const passagem = new DataTransfer();
  for (const arquivo of document.getElementById('arquivos-do-disco').files) passagem.items.add(arquivo);
  document.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: passagem }));
});

async function soltarOLote({ page, extensao, fakes }, info, nomes, { some } = {}) {
  fakes.gemini.responderFrases([FRASE_DA_PRIMEIRA]);
  fakes.gemini.responderFrases([FRASE_DA_SEGUNDA]);
  await extensao.gravarStorage({ geminiApiKey: 'chave-de-teste' });
  await page.goto(extensao.url('bookreader/bookreader.html'));
  const caminhos = nomes.map(nome => info.outputPath(nome));
  for (const caminho of caminhos) fs.writeFileSync(caminho, PNG_1X1);
  await escolherSemEntregar(page, caminhos);
  if (some) fs.rmSync(info.outputPath(some));
  await soltarNaPagina(page);
}

test('um arquivo que sumiu do disco vai para o aviso, e as outras fotos do lote são lidas e mineradas', async ({ page, extensao, fakes }, info) => {
  await soltarOLote({ page, extensao, fakes }, info, ['a.png', 'sumida.png', 'c.png'], { some: 'sumida.png' });

  await expect(fotoNaFila(page, 'a.png')).toContainText('1 frase');
  await expect(fotoNaFila(page, 'c.png')).toContainText('1 frase');
  await expect(fotoNaFila(page, 'sumida.png')).toHaveCount(0);
  const aviso = page.getByRole('alert').filter({ hasText: NAO_ABRIU });
  await aviso.getByText('Detalhes', { exact: true }).click();
  await expect(aviso.getByText('sumida.png', { exact: true })).toBeVisible();
  await expect(page.getByText(NAO_E_FOTO)).toHaveCount(0);

  await page.getByRole('button', { name: 'Minerar 2 frases' }).click();
  await expect(page.locator('.veio-toast')).toHaveText('2 frases mineradas');
  expect((await extensao.frases()).map(frase => frase.texto).sort()).toEqual([FRASE_DA_PRIMEIRA, FRASE_DA_SEGUNDA].sort());
});

test('com todos os arquivos no disco, o lote é lido inteiro e sem aviso', async ({ page, extensao, fakes }, info) => {
  await soltarOLote({ page, extensao, fakes }, info, ['a.png', 'b.png']);

  await expect(fotoNaFila(page, 'a.png')).toContainText('1 frase');
  await expect(fotoNaFila(page, 'b.png')).toContainText('1 frase');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await extensao.frases()).toEqual([]);
});
