'use strict';

const { test, expect } = require('../fixtures');
const { estadoFinal } = require('../estado-final');
const { AGORA, INGLESAS, abrirPainel, cartoesDe, envio, marcarEEnviar, enviosCriados } = require('../apoio-do-envio');

const CARTAO = 'Envio em inglês · 3 frases';
const ACABARAM = 'As fotos grátis de hoje acabaram.';
const INTERVALO_DO_ENVIO_MS = 2_000;
const GERAR = { name: 'Gerar imagens (pago)', exact: true };
const PASSO = { stage: 'generate_images', progress: { done: 3, total: 10 }, cartoes: cartoesDe(3) };
const escolhas = fakes => fakes.anki.requisicoes.filter(r => r.caminho === '/jobs/gerar-imagens').map(r => r.dados);

test.beforeEach(({ fakes }) => {
  fakes.anki.usarRelogio(() => AGORA);
});

async function semFotosGratis({ page, extensao, fakes, relogioParado }) {
  const relogio = await relogioParado({ em: AGORA });
  await extensao.gravarStorage({ frases: INGLESAS, pm_anki_ja_conectou: true });
  await abrirPainel(page, extensao);
  await marcarEEnviar(page, INGLESAS.map(f => f.texto));
  const [job] = await enviosCriados(fakes, 1);
  fakes.anki.moverEnvio(job.jobId, { ...PASSO, esperando: { reason: 'photo_quota' } });
  await relogio.avancar(INTERVALO_DO_ENVIO_MS);
  const cartao = envio(page, CARTAO);
  await expect(cartao).toContainText(ACABARAM);
  return { job, cartao, relogio };
}

test('sem fotos grátis o cartão avisa, e só o clique em Gerar imagens (pago) segue pagando', async ({ page, extensao, fakes, relogioParado }) => {
  fakes.anki.guardarChaveNaConexao('9f3a');
  const { job, cartao, relogio } = await semFotosGratis({ page, extensao, fakes, relogioParado });
  await expect(cartao).toContainText('é pago');
  await relogio.avancar(INTERVALO_DO_ENVIO_MS);
  expect(escolhas(fakes)).toEqual([]);

  await cartao.getByRole('button', GERAR).click();

  await expect(cartao).not.toContainText(ACABARAM);
  expect(escolhas(fakes)).toEqual([{ jobId: job.jobId }]);
  expect(fakes.anki.envios[0].state).toMatchObject({ status: 'running', payingImages: true });
  await estadoFinal(extensao, { pm_envio: { envios: [{ jobId: job.jobId }] } });
});

test('quando as fotos grátis voltam o aviso sai sozinho, sem nenhum clique', async ({ page, extensao, fakes, relogioParado }) => {
  const { job, cartao, relogio } = await semFotosGratis({ page, extensao, fakes, relogioParado });

  fakes.anki.moverEnvio(job.jobId, PASSO);
  await relogio.avancar(INTERVALO_DO_ENVIO_MS);

  await expect(cartao).not.toContainText(ACABARAM);
  expect(escolhas(fakes)).toEqual([]);
  await estadoFinal(extensao, { pm_envio: { envios: [{ jobId: job.jobId }] } });
});
