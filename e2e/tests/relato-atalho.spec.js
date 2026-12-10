'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

const cardDeAtalhos = page => page.locator('#cfg-atalhos');
const linha = (page, nome) => cardDeAtalhos(page).getByRole('group', { name: nome });
const tecla = (page, nome) => linha(page, nome).locator('kbd, .cfg-gravando');
const gravar = (page, nome) => linha(page, nome).getByRole('button', { name: 'Gravar atalho' });
const restaurar = page => cardDeAtalhos(page).getByRole('button', { name: 'Restaurar atalhos padrão' });

const ALT_R = { type: 'keyboard', code: 'KeyR', altKey: true, ctrlKey: false, shiftKey: false };
const PASSOS_DA_BOAS_VINDAS = ['abertura', 'minerar', 'atalho', 'conta', 'anki', 'ia', 'automatica', 'nivel', 'chave', 'envio', 'pronto'];

async function jaConsentiu(extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
}

async function relatoUnico(fakes) {
  await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
  return relatosRecebidos(fakes)[0].corpo;
}

async function apertarNoCorpo(page, teclas) {
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press(teclas);
}

async function textosDesenhadosNaTela(page, { fora = null } = {}) {
  return page.evaluate(seletorDeFora => {
    const ATRIBUTOS = ['title', 'aria-label', 'placeholder', 'alt'];
    const NAO_DESENHAM = ['SCRIPT', 'STYLE', 'TEMPLATE'];
    const desenhado = el => !NAO_DESENHAM.includes(el.tagName) && el.checkVisibility({ visibilityProperty: true });
    const ficaDeFora = el => Boolean(seletorDeFora) && Boolean(el.closest(seletorDeFora));
    const textosDoElemento = el => [
      ...ATRIBUTOS.map(atributo => el.getAttribute(atributo)),
      ...[...el.childNodes].filter(filho => filho.nodeType === Node.TEXT_NODE).map(filho => filho.textContent.trim()),
    ].filter(Boolean);
    const elementos = raiz => [...raiz.querySelectorAll('*')].flatMap(el => [el, ...(el.shadowRoot ? elementos(el.shadowRoot) : [])]);
    return elementos(document).filter(el => desenhado(el) && !ficaDeFora(el)).flatMap(textosDoElemento).join('\n');
  }, fora);
}

test.describe('Alt+R abre a caixinha de relato', () => {
  test('no Painel, Alt+R abre a caixinha e o relato vem com "atalho" e a tela em que se estava', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await page.goto(extensao.url('painel.html#anki/ajustes'));
    await expect(page.getByRole('button', { name: /Reportar bug/ })).toBeVisible();

    await apertarNoCorpo(page, 'Alt+KeyR');
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    const corpo = await relatoUnico(fakes);
    expect(corpo.publico).toMatchObject({ tela: 'painel/anki/ajustes', por: 'atalho', atalhos: { reportar: 'Alt+R' } });
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('na Boas-vindas, Alt+R abre a caixinha e o relato vem com "atalho"', async ({ page, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await page.goto(extensao.url('painel.html#boas-vindas'));
    await expect(page.locator('#boas-vindas')).toBeVisible();

    await apertarNoCorpo(page, 'Alt+KeyR');
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    expect((await relatoUnico(fakes)).publico.por).toBe('atalho');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('com a caixinha aberta, outro Alt+R não abre uma segunda por cima', async ({ page, extensao, fakes }) => {
    await page.goto(extensao.url('painel.html#frases'));
    await expect(page.getByRole('button', { name: /Reportar bug/ })).toBeVisible();

    await apertarNoCorpo(page, 'Alt+KeyR');
    await expect(caixinha(page)).toBeVisible();
    await caixinha(page).getByRole('button', { name: 'Entendi' }).focus();
    await page.keyboard.press('Alt+KeyR');
    await page.waitForTimeout(300);

    await expect(caixinha(page)).toHaveCount(1);
    expect(relatosRecebidos(fakes)).toEqual([]);
    await estadoFinal(extensao, { pm_relato_consentido: null });
  });

  test('no vídeo, Alt+R abre a caixinha dentro do player e o relato vem com "atalho"', async ({ page, paginas, extensao, fakes }) => {
    await jaConsentiu(extensao);
    await page.goto(paginas.url('player.html'));
    await expect(page.getByRole('button', { name: /^Minerar legenda/ })).toBeVisible();

    await page.keyboard.press('Alt+KeyR');
    await expect(caixinha(page)).toBeVisible();
    await expect(page.locator('perpetualminer-overlay')).toContainText('Reportar um problema');
    await enviar(page).click();

    const corpo = await relatoUnico(fakes);
    expect(corpo.publico).toMatchObject({ tela: 'overlay', por: 'atalho', video: { haVideo: true } });
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('num campo de texto do site, Alt+R não é engolido: nem na página sem vídeo, nem ao lado de um vídeo', async ({ page, paginas, extensao, fakes }) => {
    for (const pagina of ['sem-video.html', 'player-com-campos.html']) {
      await page.goto(paginas.url(pagina));
      const campo = await page.evaluate(() => {
        let campo = document.querySelector('#campo');
        if (!campo) {
          campo = Object.assign(document.createElement('input'), { id: 'campo', type: 'text' });
          document.body.append(campo);
        }
        window.__teclas = [];
        campo.addEventListener('keydown', evento => window.__teclas.push({ codigo: evento.code, impedida: evento.defaultPrevented }));
        return '#campo';
      });
      await page.locator(campo).focus();
      await page.keyboard.press('Alt+KeyR');

      expect(await page.evaluate(() => window.__teclas.filter(t => t.codigo === 'KeyR'))).toEqual([{ codigo: 'KeyR', impedida: false }]);
      await expect(page.locator(campo)).toBeFocused();
      await expect(caixinha(page)).toHaveCount(0);
    }

    await page.goto(paginas.url('sem-video.html'));
    await page.evaluate(() => {
      window.__impedida = null;
      window.addEventListener('keydown', evento => { if (evento.code === 'KeyR') window.__impedida = evento.defaultPrevented; });
    });
    await apertarNoCorpo(page, 'Alt+KeyR');
    expect(await page.evaluate(() => window.__impedida)).toBe(false);
    await expect(caixinha(page)).toHaveCount(0);
    expect(relatosRecebidos(fakes)).toEqual([]);
    await estadoFinal(extensao, { pm_relato_consentido: null });
  });
});

test.describe('Reportar em Configurações > Atalhos', () => {
  async function abrirAtalhos(page, extensao) {
    await page.goto(extensao.url('painel.html#configuracoes/atalhos'));
    await expect(page.getByRole('button', { name: 'Atalhos', exact: true })).toHaveAttribute('aria-expanded', 'true');
  }

  test('"Reportar" aparece com Alt+R; gravar outra tecla vale na hora e voltar ao padrão volta a Alt+R', async ({ page, context, paginas, extensao }) => {
    await abrirAtalhos(page, extensao);
    await expect(linha(page, 'Reportar')).toContainText('Abre a caixinha para contar o que deu errado, na tela em que você está.');
    await expect(tecla(page, 'Reportar')).toHaveText('Alt+R');

    await gravar(page, 'Reportar').click();
    await page.keyboard.press('Control+Shift+KeyB');
    await expect(tecla(page, 'Reportar')).toHaveText('Ctrl+Shift+B');
    await estadoFinal(extensao, { pm_atalho_reportar: { type: 'keyboard', code: 'KeyB', ctrlKey: true, shiftKey: true, altKey: false } });

    await page.keyboard.press('Alt+KeyR');
    await page.waitForTimeout(300);
    await expect(caixinha(page)).toHaveCount(0);
    await apertarNoCorpo(page, 'Control+Shift+KeyB');
    await expect(caixinha(page)).toBeVisible();
    await page.keyboard.press('Escape');

    const player = await context.newPage();
    await player.goto(paginas.url('player.html'));
    await expect(player.getByRole('button', { name: /^Minerar legenda/ })).toBeVisible();
    await player.keyboard.press('Alt+KeyR');
    await player.waitForTimeout(300);
    await expect(caixinha(player)).toHaveCount(0);
    await player.keyboard.press('Control+Shift+KeyB');
    await expect(caixinha(player)).toBeVisible();
    await player.close();

    await expect(cardDeAtalhos(page)).toContainText('Padrão: Minerar legenda em Alt+S, Minerar seleção sem atalho, Reportar em Alt+R.');
    await restaurar(page).click();
    await expect(tecla(page, 'Reportar')).toHaveText('Alt+R');
    await expect(restaurar(page)).toHaveCount(0);
    await estadoFinal(extensao, { pm_atalho_reportar: ALT_R });
  });

  test('gravar para o Reportar a tecla de outro atalho é avisado, e o de outro atalho a tecla do Reportar também', async ({ page, extensao }) => {
    await abrirAtalhos(page, extensao);

    await gravar(page, 'Reportar').click();
    await page.keyboard.press('Alt+KeyS');
    await expect(linha(page, 'Reportar').getByRole('alert')).toHaveText('Esse atalho já é do Minerar legenda. Grave outro.');
    await page.keyboard.press('Escape');

    await gravar(page, 'Minerar seleção').click();
    await page.keyboard.press('Alt+KeyR');
    await expect(linha(page, 'Minerar seleção').getByRole('alert')).toHaveText('Esse atalho já é do Reportar. Grave outro.');
    await expect(caixinha(page)).toHaveCount(0);
    await page.keyboard.press('Escape');

    const gravados = await extensao.lerStorage(['pm_atalho', 'pm_atalho_reportar']);
    expect(gravados).toEqual({});
    await estadoFinal(extensao, { pm_atalho: null, pm_atalho_reportar: null });
  });

  test('a Boas-vindas grava só os atalhos de minerar: o Reportar não aparece no passo do atalho', async ({ page, extensao }) => {
    await page.goto(extensao.url('painel.html#boas-vindas/atalho'));
    await expect(page.locator('#boas-vindas').getByRole('group', { name: 'Minerar seleção' })).toBeVisible();

    await expect(page.locator('#boas-vindas').getByRole('group', { name: 'Reportar' })).toHaveCount(0);
    await estadoFinal(extensao, { pm_atalho_reportar: null });
  });
});

test.describe('Um atalho de minerar já gravado em Alt+R fica com a tecla', () => {
  const ALT_R_GRAVADO = { ...ALT_R, button: null, label: 'Alt+R' };

  test('com Minerar legenda em Alt+R, Alt+R no vídeo minera a legenda e não abre a caixinha', async ({ page, paginas, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_atalho_legenda: ALT_R_GRAVADO });
    await page.goto(paginas.url('player.html'));
    await expect(page.getByRole('button', { name: /^Minerar legenda/ })).toBeVisible();

    await page.keyboard.press('Alt+KeyR');
    await expect(page.getByRole('status')).toContainText('Frase minerada');
    await expect.poll(async () => (await extensao.frases()).map(frase => frase.texto)).toEqual(['The quiet harbor woke before the gulls did.']);
    await expect(caixinha(page)).toHaveCount(0);
    expect(relatosRecebidos(fakes)).toEqual([]);
  });

  test('com Minerar seleção em Alt+R, Alt+R com um texto selecionado minera a seleção e não abre a caixinha', async ({ page, paginas, extensao }) => {
    await extensao.gravarStorage({ pm_atalho: ALT_R_GRAVADO });
    await page.goto(paginas.url('player.html'));
    await expect(page.getByRole('button', { name: /^Minerar legenda/ })).toBeVisible();
    await page.evaluate(() => {
      const trecho = document.createRange();
      trecho.selectNodeContents(document.querySelector('#legenda'));
      window.getSelection().addRange(trecho);
    });

    await page.keyboard.press('Alt+KeyR');
    await expect.poll(async () => (await extensao.frases()).length).toBe(1);
    await expect(caixinha(page)).toHaveCount(0);
  });

  test('Configurações > Atalhos avisa na linha Reportar que o Alt+R é do Minerar legenda, e o aviso some ao gravar outra tecla', async ({ page, extensao }) => {
    await extensao.gravarStorage({ pm_atalho_legenda: ALT_R_GRAVADO });
    await page.goto(extensao.url('painel.html#configuracoes/atalhos'));
    await expect(tecla(page, 'Minerar legenda')).toHaveText('Alt+R');
    await expect(tecla(page, 'Reportar')).toHaveText('Alt+R');

    await expect(linha(page, 'Reportar').getByRole('alert')).toHaveText('Esse atalho também é do Minerar legenda, que fica com ele. Grave outro.');
    await expect(linha(page, 'Minerar legenda').getByRole('alert')).toBeHidden();
    await apertarNoCorpo(page, 'Alt+KeyR');
    await page.waitForTimeout(300);
    await expect(caixinha(page)).toHaveCount(0);

    await gravar(page, 'Reportar').click();
    await page.keyboard.press('Control+Shift+KeyB');
    await expect(tecla(page, 'Reportar')).toHaveText('Ctrl+Shift+B');
    await expect(linha(page, 'Reportar').getByRole('alert')).toBeHidden();
    await estadoFinal(extensao, { pm_atalho_reportar: { type: 'keyboard', code: 'KeyB', ctrlKey: true, shiftKey: true, altKey: false } });
  });
});

test.describe('"Alt+R" só aparece escrito em Configurações > Atalhos', () => {
  const semAltR = texto => expect(texto).not.toContain('Alt+R');

  test('no Painel inteiro, a não ser no card Atalhos aberto', async ({ page, extensao }) => {
    for (const endereco of ['#frases', '#anki/custos', '#anki/baralhos', '#anki/vocabulario', '#anki/ajustes', '#configuracoes']) {
      await page.goto(extensao.url(`painel.html${endereco}`));
      await expect(page.getByRole('button', { name: /Reportar bug/ })).toBeVisible();
      semAltR(await textosDesenhadosNaTela(page));
    }

    await page.goto(extensao.url('painel.html#configuracoes/atalhos'));
    await expect(tecla(page, 'Reportar')).toHaveText('Alt+R');
    expect(await textosDesenhadosNaTela(page), 'a busca acha o Alt+R onde ele está escrito').toContain('Alt+R');
    semAltR(await textosDesenhadosNaTela(page, { fora: '#cfg-atalhos-corpo' }));

    await page.getByRole('button', { name: /Reportar bug/ }).click();
    await expect(caixinha(page)).toBeVisible();
    semAltR(await textosDesenhadosNaTela(page, { fora: '#cfg-atalhos-corpo' }));
    await estadoFinal(extensao, { pm_atalho_reportar: null });
  });

  test('em cada passo da Boas-vindas, em Minerar de uma foto e no popup', async ({ page, extensao }) => {
    for (const passo of PASSOS_DA_BOAS_VINDAS) {
      await page.goto(extensao.url(`painel.html#boas-vindas/${passo}`));
      await expect(page.locator('#boas-vindas')).toBeVisible();
      semAltR(await textosDesenhadosNaTela(page));
    }

    await page.goto(extensao.url('bookreader/bookreader.html'));
    await expect(page.locator('body')).not.toBeEmpty();
    semAltR(await textosDesenhadosNaTela(page));

    await page.goto(extensao.url('popup/popup.html'));
    await expect(page.locator('body')).not.toBeEmpty();
    semAltR(await textosDesenhadosNaTela(page));
    await estadoFinal(extensao, { pm_atalho_reportar: null });
  });

  test('no vídeo: o botão de minerar, o círculo, o aviso e a caixinha', async ({ page, paginas, extensao }) => {
    await page.goto(paginas.url('player.html'));
    const botao = page.getByRole('button', { name: /^Minerar legenda/ });
    await expect(botao).toBeVisible();
    await botao.hover();
    semAltR(await textosDesenhadosNaTela(page));

    await page.keyboard.press('Alt+KeyS');
    await expect(page.getByRole('status')).toContainText('Frase minerada');
    semAltR(await textosDesenhadosNaTela(page));

    await page.locator('perpetualminer-overlay .pm-fixo').click();
    await expect(caixinha(page)).toBeVisible();
    semAltR(await textosDesenhadosNaTela(page));
    await expect.poll(async () => (await extensao.frases()).length).toBe(1);
  });
});
