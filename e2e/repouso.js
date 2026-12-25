'use strict';

const { expect } = require('@playwright/test');

const CICLO_MS = 15_000;
const ASSENTAR_MS = 300;
const POST_QUE_SO_LE = new Set(['/ia/estado', '/ia/chatgpt/estado', '/ia/modelo/estado', '/abrir-com-o-computador/estado', '/anki/decks', '/anki/profiles', '/custos/teto']);

const muda = r => r.metodo !== 'GET' && !POST_QUE_SO_LE.has(r.caminho);

const ESPIADA_MS = 25;
const ESPIADAS_SEM_PEDIDO = 4;
const ESPERA_DA_RESPOSTA_MS = 6_000;
const TENTATIVAS_DO_CICLO = 4;

const emVooPorPagina = new WeakMap();
const vaiParaAConexao = pedido => new URL(pedido.url()).port === '8766';

function pedidosEmVoo(page) {
  if (!emVooPorPagina.has(page)) {
    const emVoo = new Set();
    page.on('request', pedido => { if (vaiParaAConexao(pedido)) emVoo.add(pedido); });
    for (const fim of ['requestfinished', 'requestfailed']) page.on(fim, pedido => emVoo.delete(pedido));
    emVooPorPagina.set(page, emVoo);
  }
  return emVooPorPagina.get(page);
}

const darTempoAoPainelDePedir = page => page.evaluate(async () => {
  await indexedDB.databases();
  await crypto.subtle.digest('SHA-256', new Uint8Array(1));
  await chrome.storage.local.get(null);
});

async function esperarAConversaAcabar(page) {
  const emVoo = pedidosEmVoo(page);
  for (let livres = 0; livres < ESPIADAS_SEM_PEDIDO;) {
    await page.waitForTimeout(ESPIADA_MS);
    await darTempoAoPainelDePedir(page);
    livres = emVoo.size === 0 ? livres + 1 : 0;
  }
}

async function esperarAsTelas(telas) {
  for (const { page } of telas) {
    await esperarAConversaAcabar(page);
    await page.waitForTimeout(ASSENTAR_MS);
  }
}

async function umCiclo(page, esperar = '/health') {
  for (let tentativa = 0; tentativa < TENTATIVAS_DO_CICLO; tentativa++) {
    await esperarAConversaAcabar(page);
    const lida = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(esperar), { timeout: ESPERA_DA_RESPOSTA_MS });
    lida.catch(() => {});
    await page.clock.runFor(CICLO_MS);
    try {
      await (await lida).finished();
      return;
    } catch (erro) {
      if (tentativa === TENTATIVAS_DO_CICLO - 1) throw erro;
    }
  }
}

async function assentar(telas, { esperar = '/health' } = {}) {
  let anterior = null;
  for (let n = 0; n < 4; n++) {
    for (const tela of telas) await umCiclo(tela.page, esperar);
    await esperarAsTelas(telas);
    const agora = JSON.stringify(await Promise.all(telas.map(t => t.extensao.lerStorage())));
    if (agora === anterior) return;
    anterior = agora;
  }
}

async function emRepouso(page, { ciclos, fakes, extensao, tambem = [], esperar = '/health' }) {
  const telas = [{ page, extensao }, ...tambem];
  const guardado = async () => Promise.all(telas.map(t => t.extensao.lerStorage()));
  const antes = { storage: await guardado(), conexao: fakes.anki.requisicoes.length, nuvem: fakes.google.requisicoes.length };

  for (let n = 0; n < ciclos; n++) {
    for (const tela of telas) await umCiclo(tela.page, esperar);
  }
  await esperarAsTelas(telas);

  const escritasNaConexao = fakes.anki.requisicoes.slice(antes.conexao).filter(muda).map(r => `${r.metodo} ${r.caminho}`);
  const patchesNaNuvem = fakes.google.requisicoes.slice(antes.nuvem).filter(r => r.metodo === 'PATCH').map(r => `${r.metodo} ${r.url}`);
  expect(escritasNaConexao, `pedidos que mudam algo na Conexão em ${ciclos} ciclos de repouso`).toEqual([]);
  expect(patchesNaNuvem, `escritas no Firestore em ${ciclos} ciclos de repouso`).toEqual([]);
  expect(await guardado(), `chrome.storage.local em ${ciclos} ciclos de repouso`).toEqual(antes.storage);
}

module.exports = { emRepouso, assentar };
