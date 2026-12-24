'use strict';

const { test, expect, botaoFlutuante, tocarVideo } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const TRECHO = 'Every lantern along the pier flickered in the salt wind.';
const TITULO_DO_LADO = 'Notes on the harbor scene.';
const TEXTO_DO_CAMPO = 'A half-written comment.';
const VOLTAR = { type: 'mouse', button: 3, code: null, altKey: true, ctrlKey: false, shiftKey: false };
const ALT_E = { type: 'keyboard', button: null, code: 'KeyE', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+E' };
const CTRL_SHIFT_K = { type: 'keyboard', button: null, code: 'KeyK', altKey: false, ctrlKey: true, shiftKey: true, label: 'Ctrl+Shift+K' };

const textos = async extensao => (await extensao.frases()).map(frase => frase.texto);
const linha = page => page.locator('#cfg-atalhos').getByRole('group', { name: 'Minerar', exact: true });

async function abrirPlayerComTexto(page, paginas, pagina = 'player.html') {
  await page.goto(paginas.url(pagina));
  await expect(botaoFlutuante(page)).toBeVisible();
  await page.evaluate(texto => {
    document.body.append(Object.assign(document.createElement('p'), { id: 'ao-lado', textContent: texto }));
  }, TITULO_DO_LADO);
}

const selecionarAoLado = page => page.locator('#ao-lado').selectText();

async function selecionarNumCampo(page) {
  await page.evaluate(texto => {
    document.body.append(Object.assign(document.createElement('textarea'), { id: 'campo', value: texto }));
  }, TEXTO_DO_CAMPO);
  await page.locator('#campo').selectText();
  await expect(page.locator('#campo')).toBeFocused();
  expect(await page.evaluate(() => getSelection().toString())).toBe(TEXTO_DO_CAMPO);
}

async function minerouSo(page, extensao, esperado) {
  await expect.poll(() => textos(extensao)).toEqual([esperado]);
  await page.waitForTimeout(800);
  expect(await textos(extensao)).toEqual([esperado]);
}

async function apertarOVoltar(page) {
  const cdp = await page.context().newCDPSession(page);
  const base = { x: 400, y: 20, button: 'back', clickCount: 1, modifiers: 1 };
  await cdp.send('Input.dispatchMouseEvent', { ...base, type: 'mousePressed', buttons: 8 });
  await cdp.send('Input.dispatchMouseEvent', { ...base, type: 'mouseReleased', buttons: 0 });
  await cdp.detach();
}

test('sem nada gravado, Alt+S numa página sem vídeo minera o texto selecionado', async ({ page, paginas, extensao }) => {
  await page.goto(paginas.url('texto.html'));
  await page.locator('#trecho').selectText();
  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([TRECHO]);
});

test('com o vídeo tocando e legenda na tela, Alt+S minera a legenda, mesmo com texto selecionado', async ({ page, paginas, extensao }) => {
  await abrirPlayerComTexto(page, paginas);
  await tocarVideo(page);
  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyS');

  await minerouSo(page, extensao, LEGENDA);
  expect(await extensao.frases()).toHaveLength(1);
});

test('com o vídeo pausado, Alt+S minera o texto selecionado', async ({ page, paginas, extensao }) => {
  await abrirPlayerComTexto(page, paginas);
  await tocarVideo(page);
  await page.evaluate(() => document.querySelector('video').pause());
  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyS');

  await minerouSo(page, extensao, TITULO_DO_LADO);
  expect(await extensao.frases()).toHaveLength(1);
});

test('com o vídeo tocando sem legenda, Alt+S minera o texto selecionado', async ({ page, paginas, extensao }) => {
  await abrirPlayerComTexto(page, paginas, 'player-sem-legenda.html');
  await tocarVideo(page);
  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyS');

  await minerouSo(page, extensao, TITULO_DO_LADO);
  expect(await extensao.frases()).toHaveLength(1);
});

for (const estado of ['tocando', 'pausado']) {
  test(`sem nada selecionado, com o vídeo ${estado}, Alt+S minera a legenda`, async ({ page, paginas, extensao }) => {
    await abrirPlayerComTexto(page, paginas);
    if (estado === 'tocando') await tocarVideo(page);
    await page.keyboard.press('Alt+KeyS');

    await minerouSo(page, extensao, LEGENDA);
    expect(await extensao.frases()).toHaveLength(1);
  });
}

test('com o Minerar no botão do mouse e o vídeo tocando, a legenda também ganha do texto selecionado', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho_legenda: VOLTAR });
  await abrirPlayerComTexto(page, paginas);
  await tocarVideo(page);
  await selecionarAoLado(page);
  await apertarOVoltar(page);

  await minerouSo(page, extensao, LEGENDA);
});

test('com o vídeo tocando, o atalho antigo de seleção continua minerando o texto selecionado', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: ALT_E });
  await abrirPlayerComTexto(page, paginas);
  await tocarVideo(page);
  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyE');

  await minerouSo(page, extensao, TITULO_DO_LADO);
  expect(await extensao.frases()).toHaveLength(1);
});

test('com o vídeo em tela cheia, uma seleção que ficou por baixo não conta: Alt+S minera a legenda', async ({ page, paginas, extensao }) => {
  await abrirPlayerComTexto(page, paginas);
  await selecionarAoLado(page);
  await page.evaluate(() => document.querySelector('video').parentElement.requestFullscreen());
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await page.keyboard.press('Alt+KeyS');

  await expect.poll(() => textos(extensao)).toEqual([LEGENDA]);
});

test('o atalho de legenda que a pessoa gravou também minera a seleção', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho_legenda: CTRL_SHIFT_K });
  await page.goto(paginas.url('texto.html'));
  await page.locator('#trecho').selectText();
  await page.keyboard.press('Control+Shift+KeyK');

  await expect.poll(() => textos(extensao)).toEqual([TRECHO]);
});

test('o botão do mouse gravado para a legenda minera a seleção e não leva a página de volta', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho_legenda: VOLTAR });
  await page.goto(paginas.url('sem-video.html'));
  await page.goto(paginas.url('texto.html'));
  await page.locator('#trecho').selectText();
  await apertarOVoltar(page);

  await expect.poll(() => textos(extensao)).toEqual([TRECHO]);
  expect(page.url()).toContain('texto.html');
});

test('o atalho antigo de seleção continua minerando só a seleção, ao lado do Alt+S', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: ALT_E });
  await abrirPlayerComTexto(page, paginas);
  await page.keyboard.press('Alt+KeyE');
  await page.waitForTimeout(800);
  expect(await textos(extensao)).toEqual([]);

  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyE');
  await expect.poll(() => textos(extensao)).toEqual([TITULO_DO_LADO]);
});

test('com a mesma tecla no Minerar e no atalho antigo de seleção, um aperto minera uma frase só', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: ALT_E, pm_atalho_legenda: ALT_E });
  await abrirPlayerComTexto(page, paginas);
  await selecionarAoLado(page);
  await page.keyboard.press('Alt+KeyE');

  await minerouSo(page, extensao, TITULO_DO_LADO);
  expect(await extensao.frases()).toHaveLength(1);
});

test('com o Minerar no botão do mouse, o texto selecionado num campo não conta: minera a legenda', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho_legenda: VOLTAR });
  await abrirPlayerComTexto(page, paginas);
  await selecionarNumCampo(page);
  await apertarOVoltar(page);

  await minerouSo(page, extensao, LEGENDA);
});

test('o atalho antigo de seleção no botão do mouse continua minerando o texto selecionado num campo', async ({ page, paginas, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: VOLTAR });
  await abrirPlayerComTexto(page, paginas);
  await selecionarNumCampo(page);
  await apertarOVoltar(page);

  await minerouSo(page, extensao, TEXTO_DO_CAMPO);
});

test('Configurações mostra um atalho só; o antigo de seleção aparece dito na linha e fica depois de gravar outro', async ({ page, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: ALT_E });
  await page.goto(extensao.url('painel.html#configuracoes/atalhos'));

  await expect(page.locator('#cfg-atalhos').getByRole('group')).toHaveCount(2);
  await expect(linha(page)).toContainText('Minera a legenda do vídeo ou o texto que você selecionou. Se houver os dois, ganha a legenda com o vídeo tocando e a seleção com ele pausado.');
  await expect(linha(page)).toContainText('Seu atalho antigo de seleção, Alt+E, continua valendo.');

  await linha(page).getByRole('button', { name: 'Gravar atalho' }).click();
  await page.keyboard.press('Control+Shift+KeyK');
  await expect(linha(page).locator('kbd')).toHaveText('Ctrl+Shift+K');
  await expect(linha(page)).toContainText('Alt+E, continua valendo.');
  await estadoFinal(extensao, { pm_atalho_legenda: { code: 'KeyK' }, pm_atalho: { code: 'KeyE' } });
});

test('gravar no Minerar a tecla antiga de seleção junta as duas numa só', async ({ page, extensao }) => {
  await extensao.gravarStorage({ pm_atalho: ALT_E });
  await page.goto(extensao.url('painel.html#configuracoes/atalhos'));
  await linha(page).getByRole('button', { name: 'Gravar atalho' }).click();
  await page.keyboard.press('Alt+KeyE');

  await expect(linha(page).locator('kbd')).toHaveText('Alt+E');
  await expect(linha(page)).not.toContainText('continua valendo');
  await estadoFinal(extensao, { pm_atalho_legenda: { code: 'KeyE' }, pm_atalho: null });
});
