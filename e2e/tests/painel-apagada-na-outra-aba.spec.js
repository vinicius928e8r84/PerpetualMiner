'use strict';

const { test, expect } = require('../fixtures');
const envio = require('../apoio-do-envio');
const { estadoFinal } = require('../estado-final');

const UID = 'uid-duas-abas';
const HOJE = new Date().toLocaleDateString('pt-BR');
const T0 = 1_700_000_000_000;
const frase = (n, texto) => ({ id: T0 + n, texto, data: HOJE, streaming: 'netflix', idioma: 'Inglês' });

const FERRY = frase(1, 'The ferry left the harbour.');
const BAKER = frase(2, 'The baker opened at dawn.');
const TRAIN = frase(3, 'The train arrived late again.');
const SO_NA_NUVEM = frase(4, 'The lighthouse blinked twice.');
const RUSSA = { ...frase(5, 'Я улыбаюсь каждое утро.'), idioma: 'Russo' };
const NO_COMPUTADOR = [TRAIN, BAKER, FERRY];
const NA_NUVEM = [SO_NA_NUVEM, ...NO_COMPUTADOR];

const cartoes = page => page.locator('#frases-lista .veio-frase');
const cartao = (page, { id }) => page.locator(`#frases-lista .veio-frase[data-id="${id}"]`);

async function abrirSincronizado(page, extensao) {
  await page.goto(extensao.url('painel.html#frases'));
  await expect(page.locator('#shell-chip')).toContainText('Sincronizado');
  await expect(cartoes(page)).toHaveCount(NA_NUVEM.length);
}

async function apagar(page, frase) {
  await cartao(page, frase).getByRole('button', { name: 'Apagar frase', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apagar frase' }).click();
  await expect(cartao(page, frase)).toHaveCount(0);
}

async function enviarAPagina(page) {
  await page.getByRole('checkbox', { name: 'Selecionar página' }).check();
  await envio.enviarAoAnki(page).click();
}

async function frasesPedidasAoAnki(fakes) {
  await expect.poll(() => envio.pedidosDeCriar(fakes).length).toBe(1);
  return envio.pedidosDeCriar(fakes)[0].dados.entries.map(e => e.phraseId).sort();
}

const idsDe = (...frases) => frases.map(f => f.id).sort();
const idsGuardados = async extensao => (await extensao.frases()).map(f => f.id).sort();

test.beforeEach(async ({ page, extensao, fakes }) => {
  await extensao.semearSessao({ uid: UID });
  await extensao.gravarStorage({ frases: NO_COMPUTADOR, pm_migrated: UID });
  fakes.google.gravarFrases(UID, NA_NUVEM);
  await abrirSincronizado(page, extensao);
});

test('com conta, a Frase apagada numa aba sai da outra, e a que só existe na nuvem fica', async ({ page, context, extensao }) => {
  const outra = await context.newPage();
  await abrirSincronizado(outra, extensao);
  await apagar(outra, BAKER);
  await page.bringToFront();
  await expect(cartao(page, BAKER)).toHaveCount(0);
  await expect(cartoes(page)).toHaveCount(3);
  await expect(cartao(page, SO_NA_NUVEM)).toBeVisible();
  expect(await idsGuardados(extensao)).toEqual(idsDe(FERRY, TRAIN));
});

test('com conta, a Frase apagada numa aba não vai para o Anki pela outra', async ({ page, context, extensao, fakes }) => {
  const outra = await context.newPage();
  await abrirSincronizado(outra, extensao);
  await apagar(outra, BAKER);
  await expect.poll(() => fakes.google.frasesDe(UID).length).toBe(3);
  await page.bringToFront();
  await enviarAPagina(page);
  expect(await frasesPedidasAoAnki(fakes)).toEqual(idsDe(FERRY, TRAIN, SO_NA_NUVEM));
  expect(await idsGuardados(extensao)).toEqual(idsDe(FERRY, TRAIN));
});

test('com conta, a Frase que só existe na nuvem, apagada numa aba, também sai da outra', async ({ page, context, extensao }) => {
  const outra = await context.newPage();
  await abrirSincronizado(outra, extensao);
  await apagar(outra, SO_NA_NUVEM);
  await page.bringToFront();
  await expect(cartao(page, SO_NA_NUVEM)).toHaveCount(0);
  await expect(cartoes(page)).toHaveCount(3);
  expect(await idsGuardados(extensao)).toEqual(idsDe(FERRY, BAKER, TRAIN));
});

test('com conta, a Frase apagada sem aviso para esta aba é conferida antes do Envio: não vai para o Anki e sai da lista', async ({ page, extensao, fakes }) => {
  await page.evaluate(id => chrome.storage.sync.set({ [`pm_del_${id}`]: Date.now() }), SO_NA_NUVEM.id);
  await expect(cartao(page, SO_NA_NUVEM)).toBeVisible();
  await enviarAPagina(page);
  expect(await frasesPedidasAoAnki(fakes)).toEqual(idsDe(FERRY, BAKER, TRAIN));
  await expect(cartao(page, SO_NA_NUVEM)).toHaveCount(0);
  expect(await idsGuardados(extensao)).toEqual(idsDe(FERRY, BAKER, TRAIN));
});

test('com conta, a única russa apagada noutra aba enquanto o pedido em inglês espera resposta: só o Envio em inglês existe', async ({ page, context, extensao, fakes }) => {
  await extensao.gravarStorage({ frases: [RUSSA, ...NO_COMPUTADOR] });
  await expect(cartoes(page)).toHaveCount(5);
  const outra = await context.newPage();
  await outra.goto(extensao.url('painel.html#frases'));
  await expect(cartoes(outra)).toHaveCount(5);
  let soltar;
  const solto = new Promise(resolve => { soltar = resolve; });
  const seguros = [];
  await context.route('**/jobs', async route => {
    seguros.push(route.request().postDataJSON().lang);
    await solto;
    await route.fallback();
  });

  await page.bringToFront();
  await enviarAPagina(page);
  await expect.poll(() => seguros).toEqual(['en']);
  await apagar(outra, RUSSA);
  await expect(cartao(page, RUSSA)).toHaveCount(0);
  soltar();

  await page.bringToFront();
  await expect(envio.envio(page, /^Envio em /)).toHaveCount(1);
  await expect(envio.envio(page, 'Envio em inglês · 4 frases')).toContainText('Na fila');
  expect(seguros).toEqual(['en']);
  expect(await frasesPedidasAoAnki(fakes)).toEqual(idsDe(FERRY, BAKER, TRAIN, SO_NA_NUVEM));
  expect(await idsGuardados(extensao)).toEqual(idsDe(FERRY, BAKER, TRAIN));
  const [job] = fakes.anki.envios;
  await estadoFinal(extensao, { pm_envio: { envios: [{ lang: 'en', jobId: job.jobId }] } });
});
