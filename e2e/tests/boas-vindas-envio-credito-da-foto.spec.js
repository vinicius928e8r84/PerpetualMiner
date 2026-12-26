'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { INGLESAS, enviosCriados } = require('../apoio-do-envio');

const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const [MAIS_RECENTE] = INGLESAS;

test('o crédito da foto na prévia não leva a lugar nenhum, com o mouse nem com o teclado, e o Cartão segue na tela', async ({ page, extensao, fakes }) => {
  const enderecoDaFoto = 'https://fotos.exemplo/1';
  const comCredito = `<div>She gave up smoking</div><a href="${enderecoDaFoto}">Ana</a>`;
  fakes.anki.responder('POST', '/anki/card-preview', () => ({ status: 200, json: { front: comCredito, back: comCredito, css: '' } }));
  await extensao.gravarStorage({ frases: [MAIS_RECENTE], pm_auto_miner_settings: SO_O_INGLES });
  await page.goto(extensao.url('painel.html#boas-vindas/envio'));
  const [envio] = await enviosCriados(fakes, 1);
  fakes.anki.moverEnvio(envio.jobId, { stage: 'send_to_anki', cartoes: { [`${MAIS_RECENTE.id}-0`]: 'added' } });
  fakes.anki.concluirEnvio(envio.jobId);
  const cartao = page.locator('.bv-envio .previa').frameLocator('iframe').locator('body');
  const credito = cartao.getByRole('link', { name: 'Ana' });
  const visitas = [];
  page.context().on('request', pedido => { if (pedido.url().startsWith(enderecoDaFoto)) visitas.push(pedido.url()); });

  await credito.click();
  await credito.press('Enter');

  await expect(page.getByRole('button', { name: 'Abrir no Anki', exact: true })).toBeVisible();
  await expect(cartao).toContainText('She gave up smoking');
  await expect(credito).toBeFocused();
  expect(visitas).toEqual([]);
  await estadoFinal(extensao, { pm_boas_vindas: { primeiroEnvio: { chegou: true } } });
});
