'use strict';

const { test, expect } = require('../fixtures');

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const MIN_12 = 'A mineração não respondeu';

const aviso = page => page.getByRole('status');
const reportarDoAviso = page => aviso(page).getByRole('button', { name: 'Reportar', exact: true });
const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const relatosRecebidos = fakes => fakes.relatos.relatosRecebidos();

async function abrirPlayer(page, paginas, extensao) {
  await extensao.gravarStorage({ pm_relato_consentido: true });
  await page.goto(paginas.url('player.html'));
  await expect(page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true })).toBeVisible();
}

// O gancho do teste: o service worker minera de verdade, mas a resposta de MINERAR fica presa até soltarAsRespostas.
const segurarAsRespostasDeMinerar = extensao => extensao.serviceWorker.evaluate(() => {
  globalThis.__respostasSeguradas = [];
  chrome.runtime.onMessage.removeListener(aoReceberMensagem);
  chrome.runtime.onMessage.addListener((pedido, remetente, responder) => {
    if (pedido.type !== 'MINERAR') return aoReceberMensagem(pedido, remetente, responder);
    return aoReceberMensagem(pedido, remetente, resposta => globalThis.__respostasSeguradas.push(() => responder(resposta)));
  });
});

const respostasSeguradas = extensao => extensao.serviceWorker.evaluate(() => globalThis.__respostasSeguradas.length);

const soltarAsRespostas = extensao => extensao.serviceWorker.evaluate(() => {
  for (const soltar of globalThis.__respostasSeguradas.splice(0)) soltar();
});

async function minerarSemResposta(page, extensao) {
  await segurarAsRespostasDeMinerar(extensao);
  await page.keyboard.press('Alt+KeyS');
  await expect.poll(() => respostasSeguradas(extensao)).toBe(1);
}

test.describe('Minerar sem resposta do service worker (MIN-12)', () => {
  test('sem resposta em 2,5 s, o aviso diz que a mineração não respondeu, com Reportar; a resposta que chega depois troca o aviso pelo resultado', async ({ page, paginas, extensao, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);
    await minerarSemResposta(page, extensao);

    await relogio.avancar(2400);
    await expect(page.getByText(MIN_12)).toHaveCount(0);
    await relogio.avancar(100);
    await expect(aviso(page)).toContainText(MIN_12);
    await expect(aviso(page)).toContainText('Conte o que aconteceu.');
    await expect(reportarDoAviso(page)).toBeVisible();

    await soltarAsRespostas(extensao);
    await expect(aviso(page)).toContainText('Frase minerada');
    await expect(page.getByText(MIN_12)).toHaveCount(0);
    await expect(reportarDoAviso(page)).toHaveCount(0);
    expect((await extensao.frases()).map(frase => frase.texto)).toEqual([LEGENDA]);
  });

  test('a resposta que chega antes de 2,5 s não mostra o aviso', async ({ page, paginas, extensao, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);
    await minerarSemResposta(page, extensao);

    await relogio.avancar(2000);
    await soltarAsRespostas(extensao);
    await expect(aviso(page)).toContainText('Frase minerada');
    await relogio.avancar(1000);
    await expect(page.getByText(MIN_12)).toHaveCount(0);
    await expect(aviso(page)).toContainText('Frase minerada');
  });

  test('o Reportar do aviso manda o relato com aviso-de-erro, MIN-12 e a última tentativa sem-resposta', async ({ page, paginas, extensao, fakes, relogioParado }) => {
    const relogio = await relogioParado();
    await abrirPlayer(page, paginas, extensao);
    await minerarSemResposta(page, extensao);
    await relogio.avancar(2500);

    await reportarDoAviso(page).click();
    await expect(caixinha(page)).toBeVisible();
    await caixinha(page).getByRole('button', { name: 'Enviar', exact: true }).click();

    await expect.poll(() => relatosRecebidos(fakes)).toHaveLength(1);
    const [{ corpo }] = relatosRecebidos(fakes);
    expect(corpo.publico).toMatchObject({ tela: 'overlay', por: 'aviso-de-erro', codigo: 'MIN-12', video: { ultimaTentativa: 'sem-resposta' } });
    expect(corpo.privado.ultimaTentativaDeMinerar).toBe(LEGENDA);
    expect(JSON.stringify(corpo.publico)).not.toContain('harbor');

    await soltarAsRespostas(extensao);
    await expect.poll(() => extensao.frases().then(frases => frases.length)).toBe(1);
  });
});
