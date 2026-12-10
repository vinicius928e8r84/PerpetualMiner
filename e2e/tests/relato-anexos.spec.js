'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const CHAVE = 'pm_relatos_guardados';
const FILA_VAZIA = { relatos: [], esperarAte: null };
const MEGABYTE = 1024 * 1024;

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const itemDoRelato = page => page.getByRole('button', { name: /Reportar bug/ });
const campo = page => caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const anexar = page => caixinha(page).getByRole('button', { name: 'Anexar imagem' });
const miniaturas = page => caixinha(page).getByRole('img', { name: /^Imagem anexada \d$/ });
const tirar = (page, n) => caixinha(page).getByRole('button', { name: `Tirar a imagem ${n}` });
const avisoDosAnexos = page => caixinha(page).getByRole('status');
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

const AVISOS = {
  tipo: 'Só imagens PNG, JPEG ou WebP.',
  tamanho: 'Imagem acima de 5 MB não entra.',
  quantos: 'Até 3 imagens por relato.',
};

async function imagem(page, { tipo = 'image/png', cor = '#c0392b', nome } = {}) {
  const base64 = await page.evaluate(async ({ tipo, cor }) => {
    const tela = new OffscreenCanvas(40, 24);
    const pincel = tela.getContext('2d');
    pincel.fillStyle = cor;
    pincel.fillRect(0, 0, 40, 24);
    const blob = await tela.convertToBlob({ type: tipo, quality: 0.9 });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return btoa(String.fromCharCode(...bytes));
  }, { tipo, cor });
  const extensao = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[tipo];
  return { name: nome || `captura.${extensao}`, mimeType: tipo, buffer: Buffer.from(base64, 'base64') };
}

const dataUrlDe = ({ mimeType, buffer }) => `data:${mimeType};base64,${buffer.toString('base64')}`;

async function abrirACaixinha(page, extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(extensao.url('painel.html#frases'));
  await itemDoRelato(page).click();
  await expect(caixinha(page)).toBeVisible();
}

async function anexarPeloBotao(page, arquivos) {
  const [seletor] = await Promise.all([page.waitForEvent('filechooser'), anexar(page).click()]);
  expect(seletor.isMultiple()).toBe(true);
  await seletor.setFiles(arquivos);
}

const comoArquivos = arquivos => arquivos.map(({ name, mimeType, buffer }) => ({ name, tipo: mimeType, base64: buffer.toString('base64') }));

async function transferenciaCom(page, arquivos) {
  return page.evaluateHandle(lista => {
    const transferencia = new DataTransfer();
    for (const { name, tipo, base64 } of lista) {
      const bytes = Uint8Array.from(atob(base64), letra => letra.charCodeAt(0));
      transferencia.items.add(new File([bytes], name, { type: tipo }));
    }
    return transferencia;
  }, comoArquivos(arquivos));
}

async function colar(page, arquivos) {
  const transferencia = await transferenciaCom(page, arquivos);
  await campo(page).evaluate((no, clipboardData) => no.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })), transferencia);
}

async function arrastar(page, arquivos) {
  const dataTransfer = await transferenciaCom(page, arquivos);
  await caixinha(page).dispatchEvent('dragenter', { dataTransfer });
  await caixinha(page).dispatchEvent('dragover', { dataTransfer });
  await expect(caixinha(page)).toHaveClass(/relato--soltar/);
  await caixinha(page).dispatchEvent('drop', { dataTransfer });
}

async function enviarEReceber(page, fakes) {
  const antes = relatosRecebidos(fakes).length;
  await enviar(page).click();
  await expect(caixinha(page)).toHaveCount(0);
  await expect.poll(() => relatosRecebidos(fakes).length).toBe(antes + 1);
  return relatosRecebidos(fakes).at(-1).corpo;
}

test.describe('Anexar imagem no relato', () => {
  test('o botão "Anexar imagem" e a linha "colar ou arrastar uma imagem" ficam abaixo do campo; o anexo vai só na parte privada', async ({ page, extensao, fakes }) => {
    await abrirACaixinha(page, extensao);
    await expect(caixinha(page)).toContainText('colar ou arrastar uma imagem');
    const [doCampo, doBotao] = [await campo(page).boundingBox(), await anexar(page).boundingBox()];
    expect(doBotao.y).toBeGreaterThanOrEqual(doCampo.y + doCampo.height);
    await expect(miniaturas(page)).toHaveCount(0);

    const png = await imagem(page);
    await anexarPeloBotao(page, [png]);

    await expect(miniaturas(page)).toHaveCount(1);
    await expect(tirar(page, 1)).toBeVisible();
    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.privado.anexos).toEqual([dataUrlDe(png)]);
    expect(corpo.descricao).toBe('');
    expect(JSON.stringify(corpo.publico)).not.toContain('data:');
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('colar (Ctrl+V) e arrastar para a caixinha também anexam, na ordem', async ({ page, extensao, fakes }) => {
    await abrirACaixinha(page, extensao);
    const [jpeg, webp] = [await imagem(page, { tipo: 'image/jpeg', cor: '#2e86c1' }), await imagem(page, { tipo: 'image/webp', cor: '#28b463' })];

    await campo(page).fill('o botão some');
    await colar(page, [jpeg]);
    await expect(miniaturas(page)).toHaveCount(1);
    await expect(campo(page)).toHaveValue('o botão some');
    await arrastar(page, [webp]);
    await expect(miniaturas(page)).toHaveCount(2);
    await expect(caixinha(page)).not.toHaveClass(/relato--soltar/);

    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.privado.anexos).toEqual([dataUrlDe(jpeg), dataUrlDe(webp)]);
    expect(corpo.descricao).toBe('o botão some');
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('o "x" da miniatura tira o anexo antes de enviar', async ({ page, extensao, fakes }) => {
    await abrirACaixinha(page, extensao);
    const [vermelha, azul] = [await imagem(page, { nome: 'a.png' }), await imagem(page, { cor: '#1f618d', nome: 'b.png' })];
    await anexarPeloBotao(page, [vermelha, azul]);
    await expect(miniaturas(page)).toHaveCount(2);

    await tirar(page, 1).click();

    await expect(miniaturas(page)).toHaveCount(1);
    await expect(tirar(page, 2)).toHaveCount(0);
    await expect(tirar(page, 1)).toBeFocused();
    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.privado.anexos).toEqual([dataUrlDe(azul)]);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('o que não é PNG, JPEG ou WebP, o que passa de 5 MB e a 4ª imagem não entram, com um aviso, e o resto vai', async ({ page, extensao, fakes }) => {
    await abrirACaixinha(page, extensao);
    const gif = { name: 'anima.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') };
    await anexarPeloBotao(page, [gif]);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.tipo);
    await expect(miniaturas(page)).toHaveCount(0);

    const disfarcado = { name: 'nao-e-imagem.png', mimeType: 'image/png', buffer: Buffer.from('isto é texto, não uma imagem') };
    await colar(page, [disfarcado]);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.tipo);
    await expect(miniaturas(page)).toHaveCount(0);

    const grande = { name: 'grande.png', mimeType: 'image/png', buffer: Buffer.alloc((5 * MEGABYTE) + 1, 7) };
    await anexarPeloBotao(page, [grande]);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.tamanho);
    await expect(miniaturas(page)).toHaveCount(0);

    const quatro = await Promise.all(['#111111', '#222222', '#333333', '#444444'].map((cor, i) => imagem(page, { cor, nome: `${i}.png` })));
    await anexarPeloBotao(page, quatro);
    await expect(miniaturas(page)).toHaveCount(3);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.quantos);
    await expect(enviar(page)).toBeEnabled();

    await colar(page, [await imagem(page, { cor: '#555555' })]);
    await expect(miniaturas(page)).toHaveCount(3);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.quantos);

    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.privado.anexos).toEqual(quatro.slice(0, 3).map(dataUrlDe));
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('um anexo que entra depois de um aviso limpa o aviso', async ({ page, extensao }) => {
    await abrirACaixinha(page, extensao);
    await anexarPeloBotao(page, [{ name: 'anima.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') }]);
    await expect(avisoDosAnexos(page)).toHaveText(AVISOS.tipo);

    await anexarPeloBotao(page, [await imagem(page)]);

    await expect(miniaturas(page)).toHaveCount(1);
    await expect(avisoDosAnexos(page)).toHaveText('');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('sem internet os anexos ficam guardados com o relato e vão juntos quando a rede volta', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirACaixinha(page, extensao);
    const [png, jpeg] = [await imagem(page), await imagem(page, { tipo: 'image/jpeg', cor: '#2e86c1' })];
    await anexarPeloBotao(page, [png, jpeg]);
    await expect(miniaturas(page)).toHaveCount(2);
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' })).toBeVisible();
    await expect.poll(async () => ((await extensao.lerStorage([CHAVE]))[CHAVE]?.relatos ?? []).map(({ corpo }) => corpo.privado.anexos))
      .toEqual([[dataUrlDe(png), dataUrlDe(jpeg)]]);
    const tentativas = relatosRecebidos(fakes).length;

    fakes.relatos.devolverARede();
    await page.locator('#relato-faixa').getByRole('button', { name: 'Tentar agora' }).click();

    await expect.poll(() => relatosRecebidos(fakes).length).toBe(tentativas + 1);
    expect(relatosRecebidos(fakes).at(-1).corpo.privado.anexos).toEqual([dataUrlDe(png), dataUrlDe(jpeg)]);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('no vídeo, a caixinha do player também anexa, e o anexo chega ao Worker', async ({ page, paginas, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(paginas.url('player.html'));
    const botaoDeMinerar = page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
    await expect(botaoDeMinerar).toBeVisible();
    await botaoDeMinerar.hover();
    await page.locator('perpetualminer-overlay .pm-fixo').click();
    await expect(caixinha(page)).toBeVisible();

    const png = await imagem(page);
    await anexarPeloBotao(page, [png]);
    await expect(miniaturas(page)).toHaveCount(1);

    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.publico.tela).toBe('overlay');
    expect(corpo.privado.anexos).toEqual([dataUrlDe(png)]);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('no popup, a caixinha também anexa, e o anexo chega ao Worker', async ({ page, extensao, fakes }) => {
    await page.setViewportSize({ width: 340, height: 600 });
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(extensao.url('popup/popup.html'));
    await page.getByRole('banner').getByRole('button', { name: 'Reportar' }).click();
    await expect(caixinha(page)).toBeVisible();

    const png = await imagem(page);
    await colar(page, [png]);
    await expect(miniaturas(page)).toHaveCount(1);
    const caixa = await caixinha(page).boundingBox();
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(600);

    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.publico.tela).toBe('popup');
    expect(corpo.privado.anexos).toEqual([dataUrlDe(png)]);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });

  test('em Minerar de uma foto, a imagem solta na caixinha vira anexo do relato e não entra na fila de fotos', async ({ page, extensao, fakes }) => {
    await extensao.gravarStorage({ geminiApiKey: 'chave-de-teste', pm_relato_consentido: true });
    await page.goto(extensao.url('bookreader/bookreader.html'));
    await expect(page.getByRole('heading', { name: 'Minerar de uma foto' })).toBeVisible();
    await page.locator('header.foto-topo').getByRole('button', { name: 'Reportar', exact: true }).click();
    await expect(caixinha(page)).toBeVisible();

    const png = await imagem(page);
    await arrastar(page, [png]);
    await expect(miniaturas(page)).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'Fotos' }).getByRole('listitem')).toHaveCount(0);

    const corpo = await enviarEReceber(page, fakes);
    expect(corpo.publico.tela).toBe('minerar-foto');
    expect(corpo.privado.anexos).toEqual([dataUrlDe(png)]);
    await expect(page.getByRole('list', { name: 'Fotos' }).getByRole('listitem')).toHaveCount(0);
    expect(fakes.gemini.chamadas).toHaveLength(0);
    await estadoFinal(extensao, { [CHAVE]: FILA_VAZIA });
  });
});
