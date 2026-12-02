'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const contrato = JSON.parse(fs.readFileSync(path.join(raiz, 'relato', 'contrato', 'exemplos.json'), 'utf8'));

const PESSOAL = {
  chaveDoGemini: 'AIzaSyCHAVE-DO-GEMINI-0123456789',
  email: 'ana.souza@example.com',
  nome: 'Ana Souza',
  frase: 'Eu nunca vou esquecer aquela noite em Lisboa',
  baralho: 'PerpetualMiner::Baralho Secreto da Ana',
};
const OUTROS_DADOS_PRIVADOS = ['uid-da-ana', 'AIza', 'ankiBridgePresets'];
const TEXTO_DO_CONSENTIMENTO = 'O relato leva uma captura da tela e dados técnicos, que só o dono vê.';

const passo = texto => console.log(`ok: ${texto}`);

async function abrirOChromium({ pasta, worker }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

async function prepararOPainel(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(dados => chrome.storage.local.set(dados), {
    geminiApiKey: PESSOAL.chaveDoGemini,
    pm_user_info: { uid: 'uid-da-ana', email: PESSOAL.email, displayName: PESSOAL.nome, photoURL: '' },
    frases: [{ id: 1, texto: PESSOAL.frase, idioma: 'Inglês' }],
    ankiBridgePresets: { en: { deckName: PESSOAL.baralho } },
  });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`chrome-extension://${new URL(sw.url()).host}/painel/painel.html#frases`);
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  return {
    page,
    caixinha,
    item: page.getByRole('button', { name: /Reportar bug/ }),
    enviar: caixinha.getByRole('button', { name: 'Enviar', exact: true }),
    entendi: caixinha.getByRole('button', { name: 'Entendi' }),
    lerStorage: chaves => sw.evaluate(c => chrome.storage.local.get(c), chaves),
    foto: nome => page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }),
  };
}

async function itemAbreACaixinha({ item, caixinha, foto }) {
  await item.waitFor();
  await item.click();
  await caixinha.waitFor();
  await foto('1-caixinha-primeira-vez.png');
  passo('o item da lateral abre a caixinha');
}

async function consentimentoUmaVez({ page, item, caixinha, enviar, entendi, lerStorage, foto }, worker) {
  assert.ok((await caixinha.textContent()).includes(TEXTO_DO_CONSENTIMENTO));
  assert.strictEqual(await enviar.isDisabled(), true, 'antes do Entendi o Enviar não vale');
  assert.strictEqual((await lerStorage(['pm_relato_consentido'])).pm_relato_consentido, undefined);
  await entendi.click();
  assert.strictEqual((await lerStorage(['pm_relato_consentido'])).pm_relato_consentido, true);
  assert.strictEqual(await entendi.count(), 0, 'o Entendi some depois do clique');
  assert.strictEqual(await enviar.isEnabled(), true);
  await page.keyboard.press('Escape');
  await page.reload();
  await item.click();
  await caixinha.waitFor();
  assert.strictEqual(await entendi.count(), 0, 'o consentimento não volta');
  assert.strictEqual(await caixinha.getByText('só o dono vê').count(), 0);
  assert.deepStrictEqual(worker.relatos(), [], 'nada chegou ao Worker antes de Enviar');
  await foto('2-caixinha-depois-do-entendi.png');
  passo('o consentimento aparece uma vez: "Entendi" libera o Enviar e a linha não volta');
}

async function enviarSemDescricao({ page, enviar, lerStorage, foto }, worker) {
  await enviar.click();
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).waitFor();
  await foto('3-relato-enviado.png');
  const [recebido, ...resto] = worker.relatos();
  assert.strictEqual(resto.length, 0, 'um só relato chegou');
  assert.deepStrictEqual([recebido.metodo, recebido.caminho], [contrato.pedido.metodo, contrato.pedido.caminho]);
  const { corpo } = recebido;
  assert.strictEqual(corpo.formato, 1);
  assert.strictEqual(corpo.descricao, '');
  assert.strictEqual(corpo.instalacao, (await lerStorage(['pm_instalacao'])).pm_instalacao);
  assert.deepStrictEqual(corpo.privado, {});
  assert.deepStrictEqual(Object.keys(corpo.publico).sort(), Object.keys(contrato.pedido.corpo.publico).sort(), 'a parte pública é a lista fechada do contrato');
  assert.strictEqual(corpo.publico.tela, 'painel/frases');
  assert.strictEqual(corpo.publico.por, 'lugar-fixo');
  passo('o relato com a descrição vazia chegou ao Worker simulado com a lista fechada de dados técnicos');
  return corpo;
}

function semDadoPrivado(corpo) {
  const emTexto = JSON.stringify(corpo);
  for (const proibido of [...Object.values(PESSOAL), ...OUTROS_DADOS_PRIVADOS]) {
    assert.ok(!emTexto.includes(proibido), `dado privado no que o Worker recebeu: ${proibido}`);
  }
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, 'relato-recebido.json'), `${JSON.stringify(corpo, null, 2)}\n`);
  passo('nada de dado privado (chave, e-mail, nome, Frase, Baralho) no que o Worker recebeu');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-989-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const context = await abrirOChromium({ pasta, worker });
  try {
    const painel = await prepararOPainel(context);
    await itemAbreACaixinha(painel);
    await consentimentoUmaVez(painel, worker);
    semDadoPrivado(await enviarSemDescricao(painel, worker));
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
