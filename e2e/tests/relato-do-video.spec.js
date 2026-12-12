'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { pararOsRelogiosDaTelaEDoServiceWorker, AVISO_DO_LIMITE } = require('../apoio-do-limite');

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const FRASE_ERRADA = 'Frase errada? Reportar';

const botaoDeMinerar = page => page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
const aviso = page => page.getByRole('status');
const circulo = page => page.locator('perpetualminer-overlay .pm-fixo');
const reportarDoAviso = page => aviso(page).getByRole('button', { name: 'Reportar', exact: true });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const campo = page => caixinha(page).getByRole('textbox', { name: 'O que aconteceu?' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });

async function abrirPlayer(page, paginas, extensao, pagina = 'player.html') {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(paginas.url(pagina));
  await expect(botaoDeMinerar(page)).toBeVisible();
}

async function tocar(page) {
  await page.evaluate(async () => {
    const tela = document.createElement('canvas');
    tela.getContext('2d').fillRect(0, 0, 1, 1);
    const video = document.querySelector('video');
    video.srcObject = tela.captureStream();
    await video.play();
  });
}

const videoTocando = page => page.evaluate(() => !document.querySelector('video').paused);
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

async function caixaParada(no) {
  await no.evaluate(el => Promise.allSettled(el.getAnimations({ subtree: true }).map(animacao => animacao.finished)));
  return no.boundingBox();
}

test.describe('Reportar no vídeo', () => {
  test('o círculo só aparece com o mouse no botão de minerar e um clique abre a caixinha dentro do player', async ({ page, paginas, extensao }) => {
    await abrirPlayer(page, paginas, extensao);
    await expect(circulo(page)).toBeHidden();

    await botaoDeMinerar(page).hover();
    await expect(circulo(page)).toBeVisible();
    const [doBotao, doCirculo] = [await botaoDeMinerar(page).boundingBox(), await circulo(page).boundingBox()];
    expect(doCirculo.y + doCirculo.height).toBeLessThanOrEqual(doBotao.y);
    expect(Math.abs((doCirculo.x + doCirculo.width / 2) - (doBotao.x + doBotao.width / 2))).toBeLessThan(doBotao.width);

    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    await expect(campo(page)).toBeFocused();
    const [doPlayer, daCaixinha] = [await page.locator('.player').boundingBox(), await caixinha(page).boundingBox()];
    expect(daCaixinha.x).toBeGreaterThanOrEqual(doPlayer.x);
    expect(daCaixinha.y).toBeGreaterThanOrEqual(doPlayer.y);
    expect(daCaixinha.x + daCaixinha.width).toBeLessThanOrEqual(doPlayer.x + doPlayer.width);
    expect(daCaixinha.y + daCaixinha.height).toBeLessThanOrEqual(doPlayer.y + doPlayer.height);
    await expect(page.getByText(/Ctrl\s*\+?\s*Enter/i)).toHaveCount(0);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o vídeo que tocava pausa ao abrir e volta ao fechar; o que estava parado continua parado', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    await tocar(page);
    expect(await videoTocando(page)).toBe(true);

    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    expect(await videoTocando(page)).toBe(false);
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await expect(botaoDeMinerar(page)).toBeFocused();
    await expect.poll(() => videoTocando(page)).toBe(true);

    await page.evaluate(() => document.querySelector('video').pause());
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await page.waitForTimeout(400);
    expect(await videoTocando(page)).toBe(false);
    expect(relatosRecebidos(fakes)).toEqual([]);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('um relato do círculo leva a parte pública do vídeo e a privada, sem Frase', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    await tocar(page);

    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await campo(page).fill('A legenda ficou parada');
    await enviar(page).click();

    await expect(aviso(page)).toContainText('Relato enviado');
    await expect(caixinha(page)).toHaveCount(0);
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ caminho, corpo }] = relatosRecebidos(fakes);
    expect(caminho).toBe('/relatos');
    expect(corpo.descricao).toBe('A legenda ficou parada');
    expect(corpo.publico).toMatchObject({
      tela: 'overlay',
      por: 'lugar-fixo',
      video: { fonte: 'web', leitor: 'visual', haVideo: true, videos: 1, telaCheia: false, tocando: true, botao: 'no-player' },
    });
    expect(corpo.publico.video.ultimaTentativa).toBeNull();
    expect(corpo.publico).not.toHaveProperty('codigo');
    expect(corpo.privado.endereco).toMatch(/\/player\.html$/);
    expect(corpo.privado.legenda.texto).toBe(LEGENDA);
    expect(corpo.privado.legenda.forma[0]).toEqual({ tag: 'span', classes: ['caption-text'], atributos: ['id'] });
    expect(corpo.privado.legenda.forma.length).toBeLessThanOrEqual(4);
    expect(corpo.privado.tempoDoVideo).toEqual(expect.objectContaining({ atual: expect.any(Number) }));
    expect(corpo.privado).not.toHaveProperty('frase');
    expect(JSON.stringify(corpo.publico)).not.toContain(LEGENDA);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('depois de minerar, o círculo abre sozinho como "Frase errada? Reportar" e some com o aviso', async ({ page, paginas, extensao, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);

    await page.keyboard.press('Alt+KeyS');
    await expect(aviso(page)).toContainText('Frase minerada');
    await expect(circulo(page)).toBeVisible();
    await expect(circulo(page)).toContainText(FRASE_ERRADA);

    await relogio.avancar(3000);
    await expect(aviso(page)).toContainText('Frase minerada');
    await expect(circulo(page)).toContainText(FRASE_ERRADA);

    await relogio.avancar(600);
    await expect(aviso(page)).toHaveText('');
    await expect(circulo(page)).toBeHidden();
    await expect.poll(() => extensao.frases().then(frases => frases.length)).toBe(1);
  });

  test('o "Frase errada?" leva a Frase com Palavras e Contexto e a vez que se tentou minerar', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);

    await page.keyboard.press('Alt+KeyS');
    await expect(circulo(page)).toContainText(FRASE_ERRADA);
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    expect(corpo.publico).toMatchObject({ tela: 'overlay', por: 'frase-errada', video: { ultimaTentativa: expect.stringMatching(/^MIN-0[125]$/), idiomaDaCaptura: 'en' } });
    expect(corpo.privado.frase).toMatchObject({ texto: LEGENDA, contexto: expect.any(Object) });
    expect(corpo.privado.frase.palavras).toEqual(expect.any(Array));
    expect(JSON.stringify(corpo.publico)).not.toContain('harbor');
    expect(corpo.privado).not.toHaveProperty('ultimaTentativaDeMinerar');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('a falha MIN-04 traz o Reportar dentro do aviso e o relato diz "aviso-de-erro" com o código e a cor do que se viu', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    await page.locator('#legenda').evaluate(no => no.remove());

    await page.keyboard.press('Alt+KeyS');
    await expect(aviso(page)).toContainText('Ligue as legendas do player e tente de novo.');
    await expect(circulo(page)).toBeHidden();
    await reportarDoAviso(page).click();
    await expect(caixinha(page)).toBeVisible();
    await enviar(page).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    expect(corpo.publico).toMatchObject({
      tela: 'overlay', por: 'aviso-de-erro', codigo: 'MIN-04', video: { leitor: 'nenhum', haVideo: true, ultimaTentativa: 'MIN-04' },
    });
    expect(corpo.privado).not.toHaveProperty('legenda');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('a falha MIN-03 (a gravação recusada) traz o Reportar e o texto que se tentou minerar vai no privado', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    await extensao.gravarStorage({ pm_instalacao: '11111111-2222-4333-8444-555555555555' });
    await extensao.serviceWorker.evaluate(() => {
      chrome.storage.local.set = () => { throw new Error('QUOTA_BYTES quota exceeded'); };
    });

    await page.keyboard.press('Alt+KeyS');
    await expect(aviso(page)).toContainText('Não deu para minerar');
    await reportarDoAviso(page).click();
    await enviar(page).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    expect(corpo.publico).toMatchObject({ por: 'aviso-de-erro', codigo: 'MIN-03', video: { ultimaTentativa: 'MIN-03' } });
    expect(corpo.privado.ultimaTentativaDeMinerar).toBe(LEGENDA);
    expect(JSON.stringify(corpo.publico)).not.toContain('harbor');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o aviso de falha espera o mouse sair de cima antes de sumir, para dar tempo de clicar no Reportar', async ({ page, paginas, extensao, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);
    await page.locator('#legenda').evaluate(no => no.remove());

    await page.keyboard.press('Alt+KeyS');
    await expect(reportarDoAviso(page)).toBeVisible();
    await reportarDoAviso(page).hover();
    await relogio.avancar(6000);
    await expect(reportarDoAviso(page)).toBeVisible();

    await page.mouse.move(2, 2);
    await relogio.avancar(3600);
    await expect(aviso(page)).toHaveText('');
    expect(await extensao.frases()).toEqual([]);
  });

  test('a primeira vez pede o "Entendi" no player e nada sai antes dele', async ({ page, paginas, extensao, fakes }) => {
    await page.goto(paginas.url('player.html'));
    await expect(botaoDeMinerar(page)).toBeVisible();
    await botaoDeMinerar(page).hover();
    await circulo(page).click();

    await expect(caixinha(page)).toContainText('só o dono vê');
    await expect(enviar(page)).toBeDisabled();
    await caixinha(page).getByRole('button', { name: 'Entendi' }).click();
    await estadoFinal(extensao, { pm_relato_consentido: true });
    await enviar(page).click();
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
  });

  test('sem Worker alcançável, o relato fica guardado e o player diz que sai sozinho', async ({ page, paginas, extensao, fakes }) => {
    await abrirPlayer(page, paginas, extensao);
    fakes.relatos.cortarARede();
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await enviar(page).click();

    await expect(aviso(page)).toContainText('Relato guardado. Sai sozinho quando a internet voltar.');
    await expect(aviso(page).getByRole('link', { name: 'Ver' })).toHaveCount(0);
    await extensao.serviceWorker.evaluate(() => navigator.locks.request('pm-relatos-guardados', () => {}));
    const { pm_relatos_guardados: guardados } = await extensao.lerStorage(['pm_relatos_guardados']);
    expect(guardados.relatos).toHaveLength(1);
  });

  test('no limite do Worker, o player diz o limite e a hora em que o relato sai, não que falta internet', async ({ page, paginas, extensao, fakes, relogioParado }) => {
    await pararOsRelogiosDaTelaEDoServiceWorker({ relogioParado, extensao });
    await abrirPlayer(page, paginas, extensao);
    fakes.relatos.responder('limite');
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await enviar(page).click();

    await expect(aviso(page)).toContainText(AVISO_DO_LIMITE.hoje);
    await expect(aviso(page)).not.toContainText('internet');
    await extensao.serviceWorker.evaluate(() => navigator.locks.request('pm-relatos-guardados', () => {}));
    const { pm_relatos_guardados: guardados } = await extensao.lerStorage(['pm_relatos_guardados']);
    expect(guardados.relatos).toHaveLength(1);
    expect(guardados.esperarAte).toEqual(expect.any(Number));
  });

  test('o relato enviado traz o "Ver" no aviso, que abre a issue, e o aviso espera o mouse sair para sumir', async ({ page, paginas, extensao, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await enviar(page).click();

    await expect(aviso(page)).toContainText('Relato enviado');
    const ver = aviso(page).getByRole('link', { name: 'Ver' });
    await expect(ver).toHaveAttribute('href', 'https://github.com/exemplo/PerpetualMiner/issues/123');
    await expect(ver).toHaveAttribute('target', '_blank');
    await ver.hover();
    await relogio.avancar(6000);
    await expect(ver).toBeVisible();

    await page.mouse.move(2, 2);
    await relogio.avancar(3600);
    await expect(aviso(page)).toHaveText('');
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o "Frase errada? Reportar" não muda de nome nem de tamanho quando o mouse chega nele', async ({ page, paginas, extensao, relogioParado }) => {
    await relogioParado();
    await abrirPlayer(page, paginas, extensao);

    await page.keyboard.press('Alt+KeyS');
    await expect(circulo(page)).toHaveText(FRASE_ERRADA, { useInnerText: true });
    const antes = await caixaParada(circulo(page));

    await circulo(page).hover();
    await expect(circulo(page)).toHaveText(FRASE_ERRADA, { useInnerText: true });
    const depois = await caixaParada(circulo(page));
    expect(depois.width).toBeCloseTo(antes.width, 0);
    expect(depois.x).toBeCloseTo(antes.x, 0);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('espaço, k e f digitados na caixinha ficam na caixinha: o vídeo não toca, não pausa e não entra em tela cheia', async ({ page, paginas, extensao }) => {
    await abrirPlayer(page, paginas, extensao);
    await page.evaluate(() => {
      window.teclasQueChegaramAoPlayer = [];
      for (const tipo of ['keydown', 'keyup', 'keypress']) {
        document.querySelector('.player').addEventListener(tipo, evento => window.teclasQueChegaramAoPlayer.push(`${tipo}:${evento.key}`));
      }
    });
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await campo(page).pressSequentially('a k f b');

    await expect(campo(page)).toHaveValue('a k f b');
    expect(await page.evaluate(() => window.teclasQueChegaramAoPlayer)).toEqual([]);
    expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('com o player dentro de um iframe de outra origem, o círculo e a caixinha ficam dentro do iframe e o relato sai', async ({ page, paginas, extensao, fakes }) => {
    await extensao.gravarStorage({ pm_relato_consentido: true });
    await page.goto(paginas.url(`player-em-iframe.html?player=${encodeURIComponent(paginas.urlCruzada('player.html'))}`));
    const player = page.frameLocator('#player');
    const botao = player.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
    await expect(botao).toBeVisible();

    await botao.hover();
    await player.locator('perpetualminer-overlay .pm-fixo').click();
    const caixa = player.getByRole('dialog', { name: 'Reportar um problema' });
    await expect(caixa).toBeVisible();
    const [doIframe, daCaixa] = [await page.locator('#player').boundingBox(), await caixa.boundingBox()];
    expect(daCaixa.x).toBeGreaterThanOrEqual(doIframe.x);
    expect(daCaixa.y).toBeGreaterThanOrEqual(doIframe.y);
    expect(daCaixa.x + daCaixa.width).toBeLessThanOrEqual(doIframe.x + doIframe.width);
    expect(daCaixa.y + daCaixa.height).toBeLessThanOrEqual(doIframe.y + doIframe.height);

    await caixa.getByRole('textbox', { name: 'O que aconteceu?' }).fill('No iframe');
    await caixa.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(player.getByRole('status')).toContainText('Relato enviado');
    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    expect(relatosRecebidos(fakes)[0].corpo.descricao).toBe('No iframe');
  });

  test('em tela cheia o círculo e a caixinha continuam à vista, dentro do player', async ({ page, paginas, extensao }) => {
    await abrirPlayer(page, paginas, extensao);
    await page.locator('.player').evaluate(no => no.requestFullscreen());
    await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);

    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();
    const [dentro, tela] = [await caixinha(page).boundingBox(), page.viewportSize()];
    expect(dentro.x + dentro.width).toBeLessThanOrEqual(tela.width);
    expect(dentro.y + dentro.height).toBeLessThanOrEqual(tela.height);
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('o Reportar do vídeo não se mistura com o site: nada do Reportar entra no DOM da página', async ({ page, paginas, extensao }) => {
    await abrirPlayer(page, paginas, extensao);
    await botaoDeMinerar(page).hover();
    await circulo(page).click();
    await expect(caixinha(page)).toBeVisible();

    expect(await page.evaluate(() => ({
      hosts: [...document.querySelectorAll('*')].filter(no => no.shadowRoot).map(no => no.localName),
      doOverlayNoDom: document.querySelectorAll('[class*="pm-"], [class*="veio-"], [role="dialog"]').length,
    }))).toEqual({ hosts: ['perpetualminer-overlay'], doOverlayNoDom: 0 });
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
