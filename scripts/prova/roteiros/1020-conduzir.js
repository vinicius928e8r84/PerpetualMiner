'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const AVISO_DE_GUARDADO = 'Relato guardado. Sai sozinho quando a internet voltar.';
const AVISO_DE_RECUSA = 'Não deu para enviar agora';
const CRIADO = JSON.parse(fs.readFileSync(path.join(raiz, 'relato', 'contrato', 'exemplos.json'), 'utf8')).respostas.criado;

const passo = texto => console.log(`ok: ${texto}`);
const comStatus = status => ({ status, corpo: { erro: `status_${status}` } });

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
  const faixa = page.locator('#relato-faixa');
  return {
    page,
    caixinha: page.getByRole('dialog', { name: 'Reportar um problema' }),
    faixa,
    selo: page.locator('#relato-selo'),
    item: page.getByRole('button', { name: /Reportar bug/ }),
    tentarAgora: faixa.getByRole('button', { name: 'Tentar agora' }),
    guardados: async () => ((await sw.evaluate(() => chrome.storage.local.get('pm_relatos_guardados'))).pm_relatos_guardados?.relatos ?? []).map(({ corpo }) => corpo.descricao),
    foto: nome => page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }),
  };
}

async function relatar({ item, caixinha }, descricao) {
  await item.click();
  await caixinha.getByRole('textbox').fill(descricao);
  await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  await caixinha.waitFor({ state: 'detached' });
}

const toast = (painel, texto) => painel.page.locator('.veio-toast', { hasText: texto });

async function o404TiraORelatoDaFila(painel, { worker, respostas }) {
  respostas.push(comStatus(404));
  await relatar(painel, 'endereço errado');
  await toast(painel, AVISO_DE_RECUSA).waitFor();
  await painel.foto('1-404-recusado.png');
  assert.strictEqual(await toast(painel, AVISO_DE_GUARDADO).count(), 0, 'o 404 não diz que guardou');
  assert.deepStrictEqual(await painel.guardados(), [], 'o 404 não deixa o relato na fila');
  assert.strictEqual(await painel.selo.isHidden(), true, 'sem relato guardado não há selo');
  assert.deepStrictEqual(worker.relatos().map(({ corpo }) => corpo.descricao), ['endereço errado']);
  passo('um 404 do Worker: "Não deu para enviar agora", e o relato sai da fila (antes ficava guardado e travava a fila)');
}

async function semWorkerGuardaTres(painel) {
  for (const [n, descricao] of ['primeiro', 'segundo', 'terceiro'].entries()) {
    await relatar(painel, descricao);
    await painel.page.locator('#relato-selo', { hasText: String(n + 1) }).waitFor();
  }
  await toast(painel, AVISO_DE_GUARDADO).first().waitFor();
  assert.deepStrictEqual(await painel.guardados(), ['primeiro', 'segundo', 'terceiro']);
  await painel.foto('2-tres-guardados.png');
  passo('com o Worker fora do ar, os três relatos ficam guardados: selo 3');
}

async function o413EO422NaoTravamOQueVemDepois(painel, { worker, respostas }) {
  respostas.push(comStatus(413), comStatus(422), CRIADO);
  await painel.tentarAgora.click();
  await painel.selo.waitFor({ state: 'hidden' });
  await painel.faixa.waitFor({ state: 'detached' });
  await painel.foto('3-fila-vazia.png');
  assert.deepStrictEqual(worker.relatos().map(({ corpo }) => corpo.descricao), ['endereço errado', 'primeiro', 'segundo', 'terceiro'], 'saíram na ordem, um envio cada');
  assert.deepStrictEqual(await painel.guardados(), []);
  assert.strictEqual(respostas.length, 0, 'o Worker deu as três respostas pedidas');
  passo('"Tentar agora": o 413 e o 422 tiram os dois primeiros da fila e o terceiro sai com 201; selo e faixa somem');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-1020-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const respostas = [];
  const subirOWorker = porta => subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl'), porta, resposta: () => respostas.shift() ?? CRIADO });
  let worker = await subirOWorker(0);
  const { porta } = worker;
  const context = await abrirOChromium({ pasta, porta });
  try {
    const painel = await abrirOPainel(context);
    await painel.item.waitFor();
    await o404TiraORelatoDaFila(painel, { worker, respostas });
    await worker.fechar();
    await semWorkerGuardaTres(painel);
    worker = await subirOWorker(porta);
    await o413EO422NaoTravamOQueVemDepois(painel, { worker, respostas });
    fs.copyFileSync(path.join(pasta, 'relatos.jsonl'), path.join(process.env.EVIDENCIAS, 'relatos-recebidos.jsonl'));
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await worker.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
