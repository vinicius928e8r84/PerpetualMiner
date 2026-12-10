'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { AGORA, INGLESAS, RUSSA, SACK, ARM, progresso, resumo, envio, baralho, marcarEEnviar, enviosCriados } = require('../apoio-do-envio');

const caixinha = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviar = page => caixinha(page).getByRole('button', { name: 'Enviar', exact: true });
const reportar = dentro => dentro.getByRole('button', { name: 'Reportar', exact: true });
const BARALHO = 'PerpetualMiner::Baralho Secreto da Ana';

const INTERVALO_DO_ENVIO_MS = 2_000;

async function abrirComORelogioParado(page, extensao, relogioParado) {
  const relogio = await relogioParado({ em: AGORA });
  await page.goto(extensao.url('painel.html#frases'));
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  return relogio;
}

async function relatoEnviado(page, fakes) {
  await enviar(page).click();
  await expect(caixinha(page)).toHaveCount(0);
  await expect.poll(() => fakes.relatos.relatosRecebidos()).toHaveLength(1);
  return fakes.relatos.relatosRecebidos()[0].corpo;
}

test.beforeEach(async ({ extensao }) => {
  await extensao.gravarStorage({ pm_relato_consentido: true, pm_anki_ja_conectou: true });
});

test('o aviso vermelho dos Custos tem Reportar: um clique abre a caixinha e o relato vem do aviso, com o código dele', async ({ page, extensao, fakes }) => {
  fakes.anki.responder('POST', '/analytics/jobs', () => ({ status: 500, json: { error: 'internal_error' } }));
  await page.clock.setFixedTime(AGORA);
  await page.goto(extensao.url('painel.html#anki/custos'));

  const aviso = page.locator('#anki-custos').getByRole('alert');
  await expect(aviso).toContainText('Não deu para carregar os custos.');
  await expect(reportar(aviso)).toHaveAttribute('title', 'Reportar bug');
  await reportar(aviso).click();
  await expect(caixinha(page)).toBeVisible();

  const corpo = await relatoEnviado(page, fakes);
  expect(corpo.publico).toMatchObject({ tela: 'painel/anki/custos', por: 'aviso-de-erro', codigo: 'BRG-04' });
  await estadoFinal(extensao, { pm_relato_consentido: true });
});

test.describe('o Envio que não entrou inteiro', () => {
  test.beforeEach(async ({ extensao, fakes }) => {
    fakes.anki.usarRelogio(() => AGORA);
    await extensao.gravarStorage({ frases: INGLESAS, ankiBridgePresets: { en: { deckName: BARALHO } } });
  });

  test('Concluído em parte: o Baralho que falhou tem Reportar ao lado de Tentar de novo, e o relato leva a Etapa e as contagens, sem o nome do Baralho', async ({ page, extensao, fakes, relogioParado }) => {
    const relogio = await abrirComORelogioParado(page, extensao, relogioParado);
    await marcarEEnviar(page, [SACK.texto, ARM.texto]);
    const [job] = await enviosCriados(fakes, 1);
    fakes.anki.concluirEnvio(job.jobId, { falhas: [ARM.id], erroDoCartao: 'anki_write_failed' });
    await relogio.avancar(INTERVALO_DO_ENVIO_MS);

    await expect(resumo(page)).toBeVisible();
    const doIngles = baralho(page, 'Inglês');
    await expect(doIngles).toContainText('1 não entrou');
    await expect(doIngles).toContainText('Baralho Secreto da Ana');
    await expect(doIngles.locator('.relato-par').getByRole('button')).toHaveText(['Tentar de novo', 'Reportar']);
    await reportar(doIngles).click();
    await expect(caixinha(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(caixinha(page)).toHaveCount(0);
    await expect(resumo(page)).toBeVisible();
    await expect(reportar(doIngles)).toBeFocused();
    await reportar(doIngles).click();

    const corpo = await relatoEnviado(page, fakes);
    expect(corpo.publico).toMatchObject({ por: 'aviso-de-erro', codigo: 'ENV-10' });
    expect(corpo.publico.envio).toEqual({ etapa: 'partial', terminouComo: 'em_parte', cartoes: 2, falhas: 1, codigos: ['anki_write_failed'] });
    expect(JSON.stringify(corpo)).not.toContain('Secreto');
    await expect(resumo(page)).toBeVisible();
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });

  test('Não concluído, com outro Envio andando: a linha de baixo do cartão tem Reportar, com o código do que o cartão diz', async ({ page, extensao, fakes, relogioParado }) => {
    await extensao.gravarStorage({ frases: [...INGLESAS, RUSSA] });
    const relogio = await abrirComORelogioParado(page, extensao, relogioParado);
    await marcarEEnviar(page, [SACK.texto, RUSSA.texto]);
    const [doIngles, doRusso] = await enviosCriados(fakes, 2);
    fakes.anki.moverEnvio(doRusso.jobId, { stage: 'generate_cards' });
    fakes.anki.concluirEnvio(doIngles.jobId, { erro: 'anki_write_failed' });
    await relogio.avancar(INTERVALO_DO_ENVIO_MS);

    const cartao = envio(page, /^Envio em inglês/);
    await expect(cartao).toContainText('Não concluído');
    await expect(reportar(envio(page, /^Envio em russo/))).toHaveCount(0);
    await reportar(cartao).click();
    await expect(caixinha(page)).toBeVisible();

    const corpo = await relatoEnviado(page, fakes);
    expect(corpo.publico).toMatchObject({ por: 'aviso-de-erro', codigo: 'ENV-07' });
    expect(corpo.publico.envio).toEqual({ etapa: 'failed', terminouComo: null, cartoes: 2, falhas: 1, codigos: ['anki_write_failed'] });
    await expect(progresso(page)).toBeVisible();
    await estadoFinal(extensao, { pm_relato_consentido: true });
  });
});
