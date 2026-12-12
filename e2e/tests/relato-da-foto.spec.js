'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { capturaQueDemora } = require('../captura-que-demora');
const { pararOsRelogiosDaTelaEDoServiceWorker, AVISO_DO_LIMITE } = require('../apoio-do-limite');

const CHAVE = 'chave-de-teste';
const FILA = 'pm_relatos_guardados';
const FRASES_DA_PAGINA = ['The ferry left without a single passenger.', 'She folded the map along its oldest crease.'];
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const JPEG = Buffer.alloc(1234, 7);
const WEBP = Buffer.alloc(4321, 9);

const topo = page => page.locator('header.foto-topo');
const reportar = page => topo(page).getByRole('button', { name: 'Reportar', exact: true });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const fotoNaFila = (page, nome) => page.getByRole('list', { name: 'Fotos' }).getByRole('listitem').filter({ hasText: nome });

async function abrirAPagina(page, extensao, gravado = {}) {
  await extensao.gravarStorage({ geminiApiKey: CHAVE, ...gravado });
  await page.goto(extensao.url('bookreader/bookreader.html'));
  await expect(page.getByRole('heading', { name: 'Minerar de uma foto' })).toBeVisible();
}

async function relatoDoTopo(page, fakes) {
  await reportar(page).click();
  await enviar(page).click();
  await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
  await expect(page.locator('.veio-toast', { hasText: 'Relato enviado' })).toBeVisible();
  return fakes.relatos.relatosRecebidos()[0].corpo;
}

test.describe('Reportar em Minerar de uma foto', () => {
  // Exceção de teste: sem-estado-guardado — só mostra o botão e abre a caixinha; o que o relato leva é provado nos testes do envio.
  test('o botão "Reportar" fica no topo, antes de Voltar ao painel, e um clique abre a caixinha', async ({ page, extensao }) => {
    await abrirAPagina(page, extensao);

    const botoes = await topo(page).getByRole('button').allInnerTexts();
    expect(botoes.map(texto => texto.trim())).toEqual(['Reportar', 'Voltar ao painel']);
    await reportar(page).click();
    await expect(caixinha(page)).toBeVisible();
    await expect(caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
  });

  test('o relato diz minerar-foto e traz o estado, o tipo e o tamanho de cada foto, sem nome de arquivo, sem a foto e sem as frases, e a captura da tela só no privado', async ({ page, extensao, fakes }) => {
    fakes.gemini.responderFrases(FRASES_DA_PAGINA);
    fakes.gemini.falhar(429, 'Resource has been exhausted (e.g. check quota).');
    const soltarATerceira = fakes.gemini.segurarFrases([]);
    await abrirAPagina(page, extensao, { pm_relato_consentido: true });
    await page.getByLabel('Livro').fill('O Livro da Ana');

    await page.locator('#foto-arquivo').setInputFiles([
      { name: 'IMG_0001-da-Ana.png', mimeType: 'image/png', buffer: PNG_1X1 },
      { name: 'pagina secreta.jpg', mimeType: 'image/jpeg', buffer: JPEG },
      { name: 'diario.webp', mimeType: 'image/webp', buffer: WEBP },
    ]);
    await expect(fotoNaFila(page, 'pagina secreta.jpg')).toContainText('Falhou');
    await expect(fotoNaFila(page, 'diario.webp')).toContainText('Lendo…');

    const corpo = await relatoDoTopo(page, fakes);
    expect(corpo.publico).toMatchObject({ tela: 'minerar-foto', por: 'lugar-fixo' });
    expect(corpo.publico.fotos).toEqual({
      quantas: 3,
      itens: [
        { estado: 'lida', codigo: null, tipo: 'image/png', tamanho: PNG_1X1.length },
        { estado: 'falhou', codigo: 'FOT-11', tipo: 'image/jpeg', tamanho: JPEG.length },
        { estado: null, codigo: null, tipo: 'image/webp', tamanho: WEBP.length },
      ],
    });
    const tudo = JSON.stringify(corpo);
    for (const pessoal of ['IMG_0001', 'pagina secreta', 'diario', PNG_1X1.toString('base64').slice(0, 24), FRASES_DA_PAGINA[0], 'O Livro da Ana']) {
      expect(tudo).not.toContain(pessoal);
    }
    expect(Object.keys(corpo.privado).sort()).toEqual(['captura', 'mensagensDosErros']);
    expect(corpo.privado.captura, 'a captura é da tela, nunca a foto do livro').toMatch(/^data:image\/jpeg;base64,/);

    soltarATerceira();
    await expect(fotoNaFila(page, 'diario.webp')).toContainText('Sem marcações');
    await estadoFinal(extensao, { pm_relato_consentido: true, bookTitleDefault: 'O Livro da Ana' });
  });

  test('sem foto nenhuma, o relato diz zero fotos; e o consentimento da primeira vez vale aqui também', async ({ page, extensao, fakes }) => {
    await abrirAPagina(page, extensao);
    await reportar(page).click();
    await expect(caixinha(page)).toContainText('O relato leva uma captura da tela e dados técnicos, que só o dono vê.');
    await caixinha(page).getByRole('button', { name: 'Entendi' }).click();
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico).toMatchObject({ tela: 'minerar-foto', por: 'lugar-fixo', fotos: { quantas: 0, itens: [] } });
    expect(corpo.publico.ia.geminiConfigurado).toBe(true);
    expect(JSON.stringify(corpo)).not.toContain(CHAVE);
    await estadoFinal(extensao, { pm_relato_consentido: true, geminiApiKey: CHAVE });
  });

  test('Alt+R abre a caixinha e o relato diz minerar-foto e atalho, com as fotos; no campo Livro e com a caixinha aberta, Alt+R não abre outra', async ({ page, extensao, fakes }) => {
    fakes.gemini.responderFrases(FRASES_DA_PAGINA);
    await abrirAPagina(page, extensao, { pm_relato_consentido: true });
    await page.locator('#foto-arquivo').setInputFiles([{ name: 'IMG_0001-da-Ana.png', mimeType: 'image/png', buffer: PNG_1X1 }]);
    await page.getByRole('button', { name: 'Ler marcações' }).click();
    await expect(fotoNaFila(page, 'IMG_0001-da-Ana.png')).toContainText('2 frases');

    await page.getByLabel('Livro').focus();
    await page.keyboard.press('Alt+KeyR');
    await expect(page.getByLabel('Livro')).toBeFocused();
    await expect(caixinha(page)).toHaveCount(0);

    await page.getByRole('heading', { name: 'Minerar de uma foto' }).click();
    await page.keyboard.press('Alt+KeyR');
    await expect(caixinha(page)).toBeVisible();
    await page.keyboard.press('Alt+KeyR');
    await expect(caixinha(page)).toHaveCount(1);
    await enviar(page).click();

    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    const [{ corpo }] = fakes.relatos.relatosRecebidos();
    expect(corpo.publico).toMatchObject({ tela: 'minerar-foto', por: 'atalho', atalhos: { reportar: 'Alt+R' } });
    expect(corpo.publico.fotos).toEqual({ quantas: 1, itens: [{ estado: 'lida', codigo: null, tipo: 'image/png', tamanho: PNG_1X1.length }] });
    expect(JSON.stringify(corpo)).not.toContain('IMG_0001');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('dois cliques em "Reportar" e um Alt+R enquanto a captura demora abrem uma caixinha só', async ({ page, extensao, fakes }) => {
    const capturasPedidas = await capturaQueDemora(extensao);
    await abrirAPagina(page, extensao, { pm_relato_consentido: true });
    await reportar(page).click();
    await reportar(page).click();
    await page.keyboard.press('Alt+KeyR');

    await expect(caixinha(page)).toBeVisible();
    expect(await capturasPedidas(), 'só o primeiro pedido captura a tela').toBe(1);
    await expect(caixinha(page)).toHaveCount(1);
    await enviar(page).click();
    await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
    expect(fakes.relatos.relatosRecebidos()[0].corpo.publico).toMatchObject({ tela: 'minerar-foto', por: 'lugar-fixo' });
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('no limite do Worker o aviso de Minerar de uma foto diz o limite e a hora, não que falta internet', async ({ page, extensao, fakes, relogioParado }) => {
    fakes.relatos.responder('limite');
    await pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao });
    await abrirAPagina(page, extensao, { pm_relato_consentido: true });
    await reportar(page).click();
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: AVISO_DO_LIMITE.hoje })).toBeVisible();
    await expect(page.locator('.veio-toast', { hasText: 'internet' })).toHaveCount(0);
    await estadoFinal(extensao, { pm_relato_consentido: true, [FILA]: { relatos: [{ corpo: { publico: { tela: 'minerar-foto' } } }], esperarAte: expect.any(Number) } });
  });

  test('sem rede o aviso de Minerar de uma foto diz que o relato sai sozinho quando a internet voltar', async ({ page, extensao, fakes }) => {
    fakes.relatos.cortarARede();
    await abrirAPagina(page, extensao, { pm_relato_consentido: true });
    await reportar(page).click();
    await enviar(page).click();

    await expect(page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' })).toBeVisible();
    await estadoFinal(extensao, { pm_relato_consentido: true, [FILA]: { relatos: [{ corpo: { publico: { tela: 'minerar-foto' } } }], esperarAte: null } });
  });
});
