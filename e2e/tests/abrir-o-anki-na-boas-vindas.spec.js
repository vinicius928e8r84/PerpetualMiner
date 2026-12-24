'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { INGLESAS, enviosCriados } = require('../apoio-do-envio');

const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const [MAIS_RECENTE] = INGLESAS;

const card = page => page.locator('.bv-card');
const passo = page => page.locator('.bv-envio');
const botao = (page, nome) => card(page).getByRole('button', { name: nome, exact: true });
const marcaDoPasso = (page, nome) => page.locator('.bv-card').getByRole('navigation', { name: 'Como ligar' }).getByRole('button', { name: new RegExp(`^${nome}\\s*(,.*)?$`) });
const feito = nome => `${nome} , feito`;
const abrirOAnki = page => botao(page, 'Abrir o Anki');
const aberturas = fakes => fakes.abridor.pedidos().filter(p => p.mensagem.acao === 'abrir');
const idDoCartao = envio => `${envio.entries[0].phraseId}-0`;

function chegarAoAnki(fakes, envio) {
  fakes.anki.moverEnvio(envio.jobId, { stage: 'send_to_anki', cartoes: { [idDoCartao(envio)]: 'added' } });
  fakes.anki.concluirEnvio(envio.jobId);
}

async function abrirOEnvio(page, extensao, gravado, frases = [MAIS_RECENTE]) {
  await extensao.gravarStorage({ frases, pm_auto_miner_settings: SO_O_INGLES, ...gravado });
  await page.goto(extensao.url('painel.html#boas-vindas/envio'));
  await expect(card(page).getByRole('heading', { level: 2 })).toHaveText('Enviar o primeiro cartão');
}

test('quem nunca conectou, com a Conexão desligada, não vê Abrir o Anki (o abridor só existe depois de conectar)', async ({ page, extensao, fakes }) => {
  fakes.anki.desligar();
  await page.goto(extensao.url('painel.html#boas-vindas/anki'));
  await page.locator('.bv-card').getByRole('navigation', { name: 'Como ligar' }).getByRole('button', { name: 'Reiniciar o Anki' }).click();

  await expect(page.locator('#bv4-passo-titulo')).toHaveText('Reiniciar o Anki');
  await expect(page.locator('.bv-card').getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  await expect(abrirOAnki(page)).toBeHidden();
  await estadoFinal(extensao, { pm_anki_ja_conectou: null });
});

test.describe('com a permissão do abridor', () => {
  test.use({ permissaoDoAbridor: true });

  test('quem nunca conectou, na falha do primeiro Envio com a Conexão desligada, não vê Abrir o Anki', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await abrirOEnvio(page, extensao, { pm_anki_ja_conectou: null });

    const falha = passo(page).getByRole('alert');
    await expect(falha).toContainText('Este cartão não foi');
    await expect(falha.getByRole('button')).toHaveText(['Tentar de novo', 'Reportar']);
    await expect(abrirOAnki(page)).toHaveCount(0);
    await estadoFinal(extensao, { pm_anki_ja_conectou: null, pm_boas_vindas: { primeiroEnvio: { corpo: { lang: 'en' } } } });
  });

  test('quem já conectou e está com o Anki fechado: a falha tem Abrir o Anki, e quando a Conexão responde o Envio recomeça sozinho', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await abrirOEnvio(page, extensao, { pm_anki_ja_conectou: true });
    await expect(passo(page).getByRole('alert')).toContainText('A Conexão com o Anki não respondeu. Ela só funciona com o Anki aberto.');
    expect(aberturas(fakes)).toEqual([]);

    await abrirOAnki(page).click();

    await expect.poll(() => aberturas(fakes).length).toBe(1);
    await expect(botao(page, 'Abrindo o Anki…')).toHaveAttribute('aria-disabled', 'true');
    fakes.anki.ligar();
    const [envio] = await enviosCriados(fakes, 1);
    await expect(passo(page).getByRole('alert')).toHaveCount(0);
    chegarAoAnki(fakes, envio);
    await expect(passo(page)).toContainText('Cartão enviado ao Anki');
    await estadoFinal(extensao, { pm_anki_ja_conectou: true, pm_boas_vindas: { primeiroEnvio: { chegou: true, corpo: { jobId: envio.jobId } } } });
  });

  test('Abrir no Anki com o Anki já fechado (#1170): diz que a Conexão não respondeu, oferece Abrir o Anki e, com o perfil aberto, mostra a nota sozinho', async ({ page, extensao, fakes }) => {
    await abrirOEnvio(page, extensao, { pm_anki_ja_conectou: true });
    const [envio] = await enviosCriados(fakes, 1);
    chegarAoAnki(fakes, envio);
    await expect(botao(page, 'Abrir no Anki')).toBeVisible();
    fakes.anki.desligar();

    await botao(page, 'Abrir no Anki').click();

    await expect(passo(page).getByRole('alert')).toContainText('A Conexão com o Anki não respondeu. Ela só funciona com o Anki aberto.');
    await expect(passo(page).getByRole('alert')).not.toContainText('Tente de novo');
    let pedidosSemPerfil = 0;
    fakes.anki.responder('POST', '/anki/browse', () => {
      pedidosSemPerfil += 1;
      fakes.anki.pararDeResponder('POST', '/anki/browse');
      return { status: 503, json: { error: 'anki_browse_unavailable', detail: 'collection_not_open' } };
    });
    await abrirOAnki(page).click();
    await expect.poll(() => aberturas(fakes).length).toBe(1);
    fakes.anki.ligar();

    const { guid } = (await extensao.lerStorage('pm_boas_vindas')).pm_boas_vindas.primeiroEnvio;
    await expect.poll(() => pedidosSemPerfil).toBe(1);
    await expect.poll(() => fakes.anki.abertosNoAnki()).toEqual([guid]);
    await expect(passo(page).locator('.bv-falha')).toBeHidden();
    await estadoFinal(extensao, { pm_anki_ja_conectou: true, pm_boas_vindas: { primeiroEnvio: { chegou: true, guid } } });
  });

  test('a falha que não é da Conexão não oferece Abrir o Anki', async ({ page, extensao, fakes }) => {
    fakes.anki.responder('POST', '/jobs', () => ({ status: 400, json: { error: 'invalid_request' } }));
    await abrirOEnvio(page, extensao, { pm_anki_ja_conectou: true });

    await expect(passo(page).getByRole('alert')).toContainText('Algo impediu o envio.');
    await expect(abrirOAnki(page)).toHaveCount(0);
    await estadoFinal(extensao, { pm_anki_ja_conectou: true, pm_boas_vindas: { primeiroEnvio: { corpo: { lang: 'en' } } } });
  });
});

test.describe('no passo Reiniciar o Anki, com a permissão dada', () => {
  test.use({ permissaoDoAbridor: true });

  test('quem já conectou, com o Anki fechado: Abrir o Anki chama o abridor e, quando o Anki responde, o passo segue', async ({ page, extensao, fakes }) => {
    fakes.anki.desligar();
    await extensao.gravarStorage({ pm_anki_ja_conectou: true });
    await page.goto(extensao.url('painel.html#boas-vindas/anki'));
    await expect(page.locator('#bv4-passo-titulo')).toHaveText('Reiniciar o Anki');

    await abrirOAnki(page).click();

    await expect.poll(() => aberturas(fakes).length).toBe(1);
    fakes.anki.ligar();
    await expect(page.locator('#bv4-passo-titulo')).toHaveText('Abrir o Anki sozinho');
    await expect(abrirOAnki(page)).toBeHidden();
    await estadoFinal(extensao, { pm_anki_ja_conectou: true });
  });

  test('o Anki que fecha depois de achado (#1062): o passo volta a Reiniciar o Anki e oferece Abrir o Anki', async ({ page, extensao, fakes, relogioParado }) => {
    await extensao.gravarStorage({ pm_anki_ja_conectou: true });
    const relogio = await relogioParado({ em: new Date('2026-09-18T12:00:00') });
    await page.goto(extensao.url('painel.html#boas-vindas/anki'));
    await expect(page.locator('#bv4-status')).toHaveText(/^Achei o Anki/);
    await expect(abrirOAnki(page)).toBeHidden();
    for (const nome of ['Ter o Anki', 'Pôr a Conexão no Anki', 'Reiniciar o Anki', 'Abrir o Anki sozinho']) {
      await expect(marcaDoPasso(page, nome)).toHaveAccessibleName(feito(nome));
    }

    fakes.anki.desligar();
    await relogio.avancar(15_000);
    await expect(page.locator('#bv4-status')).toHaveText('Conexão com o Anki: desligada');
    await expect(page.locator('#bv4-passo-titulo')).toHaveText('Reiniciar o Anki');
    await expect(abrirOAnki(page)).toBeVisible();
    await expect(marcaDoPasso(page, 'Ter o Anki')).toHaveAccessibleName(feito('Ter o Anki'));
    await expect(marcaDoPasso(page, 'Pôr a Conexão no Anki')).toHaveAccessibleName(feito('Pôr a Conexão no Anki'));
    await expect(marcaDoPasso(page, 'Reiniciar o Anki')).toHaveAccessibleName('Reiniciar o Anki');
    await expect(marcaDoPasso(page, 'Abrir o Anki sozinho')).toHaveAccessibleName(feito('Abrir o Anki sozinho'));

    await abrirOAnki(page).click();
    await expect.poll(() => aberturas(fakes).length).toBe(1);
    fakes.anki.ligar();
    await relogio.avancar(15_000);
    await expect(page.locator('#bv4-status')).toHaveText(/^Achei o Anki/);
    await expect(abrirOAnki(page)).toBeHidden();
    await expect(marcaDoPasso(page, 'Reiniciar o Anki')).toHaveAccessibleName(feito('Reiniciar o Anki'));
    await estadoFinal(extensao, { pm_anki_ja_conectou: true });
  });
});
