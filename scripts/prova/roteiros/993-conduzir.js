'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const AVISO_DE_GUARDADO = 'Relato guardado. Sai sozinho quando a internet voltar.';

const passo = texto => console.log(`ok: ${texto}`);

async function reservarUmaPorta(pasta) {
  const provisorio = await subir({ arquivoDosRelatos: path.join(pasta, 'provisorio.jsonl') });
  const { porta } = provisorio;
  await provisorio.fechar();
  return porta;
}

async function abrirOChromium({ pasta, porta }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

async function abrirOPainel(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`chrome-extension://${new URL(sw.url()).host}/painel/painel.html#frases`);
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  const faixa = page.locator('#relato-faixa');
  return {
    page,
    sw,
    caixinha,
    faixa,
    selo: page.locator('#relato-selo'),
    item: page.getByRole('button', { name: /Reportar bug/ }),
    tentarAgora: faixa.getByRole('button', { name: 'Tentar agora' }),
    guardados: async () => ((await sw.evaluate(() => chrome.storage.local.get('pm_relatos_guardados'))).pm_relatos_guardados?.relatos ?? []).map(({ corpo }) => corpo.descricao),
    alarme: () => sw.evaluate(() => chrome.alarms.get('pm-relatos-guardados').then(alarme => alarme?.periodInMinutes ?? null)),
    foto: nome => page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }),
  };
}

async function relatar({ item, caixinha }, descricao) {
  await item.click();
  await caixinha.getByRole('textbox').fill(descricao);
  await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  await caixinha.waitFor({ state: 'detached' });
}

async function semWorkerORelatoFicaGuardado(painel) {
  await painel.item.waitFor();
  assert.strictEqual(await painel.selo.isHidden(), true, 'sem relato guardado não há selo');
  assert.strictEqual(await painel.faixa.count(), 0, 'sem relato guardado não há faixa');
  await relatar(painel, 'primeiro, sem internet');
  await painel.page.locator('.veio-toast', { hasText: AVISO_DE_GUARDADO }).waitFor();
  assert.strictEqual(await painel.page.locator('.veio-toast', { hasText: 'Não deu para enviar agora' }).count(), 0);
  await painel.foto('1-relato-guardado.png');
  assert.strictEqual(await painel.selo.textContent(), '1');
  await painel.faixa.waitFor();
  assert.ok((await painel.faixa.textContent()).includes('1 relato guardado'));
  await painel.tentarAgora.waitFor();
  assert.deepStrictEqual(await painel.guardados(), ['primeiro, sem internet']);
  assert.strictEqual(await painel.alarme(), 15, 'o alarme de 15 minutos existe enquanto há relato guardado');
  passo('sem o Worker no ar o relato fica guardado: aviso, selo 1 e "1 relato guardado · Tentar agora"');
}

async function oSegundoEntraAtras(painel) {
  await relatar(painel, 'segundo, ainda sem internet');
  await painel.page.locator('#relato-selo', { hasText: '2' }).waitFor();
  assert.ok((await painel.faixa.textContent()).includes('2 relatos guardados'));
  await painel.foto('2-dois-guardados.png');
  assert.deepStrictEqual(await painel.guardados(), ['primeiro, sem internet', 'segundo, ainda sem internet']);
  passo('o segundo relato entra atrás do primeiro: selo 2 e "2 relatos guardados"');
}

async function tentarAgoraComOWorkerDeVolta(painel, { pasta, porta }) {
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl'), porta });
  try {
    assert.deepStrictEqual(worker.relatos(), [], 'nada chegou ao Worker antes do Tentar agora');
    await painel.tentarAgora.click();
    await painel.selo.waitFor({ state: 'hidden' });
    await painel.faixa.waitFor({ state: 'detached' });
    await painel.foto('3-fila-vazia.png');
    assert.deepStrictEqual(worker.relatos().map(({ corpo }) => corpo.descricao), ['primeiro, sem internet', 'segundo, ainda sem internet'], 'saíram na ordem em que foram feitos');
    assert.deepStrictEqual(await painel.guardados(), []);
    assert.strictEqual(await painel.alarme(), null, 'sem relato guardado o alarme sai');
    fs.copyFileSync(path.join(pasta, 'relatos.jsonl'), path.join(process.env.EVIDENCIAS, 'relatos-recebidos.jsonl'));
    passo('com o Worker de volta, "Tentar agora" manda os dois na ordem; selo e faixa somem e o alarme sai');
  } finally {
    await worker.fechar();
  }
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-993-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const porta = await reservarUmaPorta(pasta);
  const context = await abrirOChromium({ pasta, porta });
  try {
    const painel = await abrirOPainel(context);
    await semWorkerORelatoFicaGuardado(painel);
    await oSegundoEntraAtras(painel);
    await tentarAgoraComOWorkerDeVolta(painel, { pasta, porta });
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
