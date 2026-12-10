'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const A_FRASE = { id: 1765400000005, texto: 'She hit the sack early.', data: '10/12/2026', streaming: 'netflix', idioma: 'Inglês', keywords: ['sack@3'] };
const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const FRASES_DA_PAGINA = ['The ferry left without a single passenger.', 'She folded the map along its oldest crease.'];
const LIVRO = 'O Livro da Ana';
const GEMINI = /^https:\/\/generativelanguage\.googleapis\.com\//;

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const guardar = (nome, dados) => fs.writeFileSync(evidencia(nome), `${JSON.stringify(dados, null, 2)}\n`);
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

function conexaoQueNaoResponde() {
  const presos = new Set();
  const servidor = http.createServer((pedido, resposta) => { presos.add(resposta); });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    porta: servidor.address().port,
    pedidos: () => presos.size,
    cair: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

async function abrirOChromium({ pasta, worker, conexao }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    viewport: { width: 1280, height: 800 },
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}, MAP 127.0.0.1:8766 127.0.0.1:${conexao.porta}, MAP localhost:8766 127.0.0.1:${conexao.porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

async function oWorkerAceita(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), corpo, 'o Worker aceita o relato sem tirar nenhum campo');
}

const caixinhaDe = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const umCliqueEnvia = (page, worker, botao, nome) => umRelatoEnvia(page, worker, () => botao.click(), nome);
const oAtalhoEnvia = (page, worker, foraDeCampo, nome) => umRelatoEnvia(page, worker, async () => {
  await foraDeCampo.click();
  await page.keyboard.press('Alt+KeyR');
}, nome);

async function umRelatoEnvia(page, worker, abrirACaixinha, nome) {
  const antes = worker.relatos().length;
  const caixinha = caixinhaDe(page);
  await abrirACaixinha();
  await caixinha.waitFor();
  assert.ok(await caixinha.getByRole('textbox', { name: 'O que aconteceu?' }).evaluate(el => el === document.activeElement), 'abre a caixinha com o campo focado');
  await page.screenshot({ path: evidencia(`${nome}-caixinha.png`) });
  await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).last().waitFor();
  for (let tentativa = 0; tentativa < 100 && worker.relatos().length === antes; tentativa++) await esperar(50);
  const novos = worker.relatos().slice(antes);
  assert.strictEqual(novos.length, 1, 'um clique, um relato');
  guardar(`${nome}.json`, novos[0].corpo);
  await oWorkerAceita(novos[0].corpo);
  return novos[0].corpo;
}

async function boasVindas(context, sw, worker, conexao) {
  const id = new URL(sw.url()).host;
  await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_relato_consentido: true, frases: [A_FRASE], pm_auto_miner_settings: SO_O_INGLES });
  const page = await context.newPage();
  const lista = page.getByRole('navigation', { name: 'Passos da configuração' });
  const item = lista.getByRole('button', { name: /Reportar bug/ });
  const abrir = async passoDaTela => {
    await page.goto(`chrome-extension://${id}/painel/painel.html#boas-vindas${passoDaTela && `/${passoDaTela}`}`);
    await page.locator('.bv-card h2').waitFor();
  };

  for (const [passoDaTela, numero] of [['', 0], ['atalho', 2], ['pronto', 10]]) {
    await abrir(passoDaTela);
    assert.match(await item.innerText(), /Reportar bug\s+Travou num passo\? Conte aqui\./);
    assert.ok(await lista.evaluate(nav => nav.lastElementChild.textContent.includes('Reportar bug')), 'o item é o último da lista');
    const corpo = await umCliqueEnvia(page, worker, item, `boas-vindas-passo-${numero}`);
    assert.strictEqual(corpo.publico.tela, `boas-vindas/passo-${numero}`);
    assert.strictEqual(corpo.publico.por, 'lugar-fixo');
    assert.ok(!('estadoDoPasso' in corpo.publico.boasVindas) && !('codigo' in corpo.publico.boasVindas), 'sem falha nem espera, sem estado');
    await page.keyboard.press('Escape');
  }
  passo('o item "Reportar bug / Travou num passo? Conte aqui." fecha a lista de passos; na abertura, no passo 2 e em Tudo pronto o relato diz boas-vindas/passo-0, -2 e -10, lugar-fixo, sem estado');

  await abrir('envio');
  const envio = page.locator('.bv-envio');
  await page.locator('.bv-envio[data-estado="enviando"]').waitFor();
  assert.ok(conexao.pedidos() > 0, 'o Envio está esperando a Conexão');
  await page.screenshot({ path: evidencia('boas-vindas-passo-9-enviando.png') });
  const corpo = await umCliqueEnvia(page, worker, item, 'boas-vindas-passo-9-esperando');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.boasVindas.estadoDoPasso, corpo.publico.boasVindas.codigo], ['boas-vindas/passo-9', 'esperando', 'ONB-23']);
  passo('o primeiro Envio ainda indo (Enviando…, a Conexão segura o pedido): o relato traz esperando e ONB-23');
  await page.keyboard.press('Escape');

  await conexao.cair();
  await envio.getByRole('alert').filter({ hasText: 'Este cartão não foi' }).waitFor({ timeout: 60_000 });
  await page.screenshot({ path: evidencia('boas-vindas-passo-9-falhou.png') });
  const falhou = await umCliqueEnvia(page, worker, item, 'boas-vindas-passo-9-falhou');
  assert.deepStrictEqual([falhou.publico.tela, falhou.publico.boasVindas.estadoDoPasso, falhou.publico.boasVindas.codigo], ['boas-vindas/passo-9', 'falhou', 'ONB-23']);
  passo('a Conexão com o Anki cai no meio do Envio ("Este cartão não foi"): o relato traz falhou e ONB-23');
  await page.keyboard.press('Escape');

  const peloAtalho = await oAtalhoEnvia(page, worker, page.locator('.bv-card h2'), 'boas-vindas-passo-9-alt-r');
  assert.deepStrictEqual(
    [peloAtalho.publico.tela, peloAtalho.publico.por, peloAtalho.publico.boasVindas.estadoDoPasso, peloAtalho.publico.boasVindas.codigo, peloAtalho.publico.atalhos.reportar],
    ['boas-vindas/passo-9', 'atalho', 'falhou', 'ONB-23', 'Alt+R'],
  );
  passo('Alt+R no mesmo passo 9: a caixinha abre e o relato diz boas-vindas/passo-9, atalho, falhou e ONB-23');
  await page.close();
}

function geminiDeMentira(context) {
  const fila = [
    route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: FRASES_DA_PAGINA.join('\n') }] } }] }) }),
    route => route.abort('internetdisconnected'),
  ];
  let soltar;
  const segurada = new Promise(resolve => { soltar = resolve; });
  return context.route(GEMINI, async route => {
    const proxima = fila.shift();
    if (proxima) return proxima(route);
    await segurada;
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: FRASES_DA_PAGINA[0] }] } }] }) }).catch(() => {});
  }).then(() => soltar);
}

async function umJpegDeVerdade(context) {
  const page = await context.newPage();
  await page.setContent('<body style="margin:0;background:#f4efe6;font:20px serif;padding:24px">Uma página de livro, em JPEG.</body>');
  const jpeg = await page.screenshot({ type: 'jpeg', quality: 80 });
  await page.close();
  return jpeg;
}

async function minerarDeUmaFoto(context, sw, worker) {
  const id = new URL(sw.url()).host;
  const soltar = await geminiDeMentira(context);
  const fotos = [
    { name: 'IMG_0001-da-Ana.png', mimeType: 'image/png', buffer: fs.readFileSync(path.join(raiz, 'e2e', 'pages', 'pagina-marcada.png')) },
    { name: 'pagina secreta.jpg', mimeType: 'image/jpeg', buffer: await umJpegDeVerdade(context) },
    { name: 'diario.webp', mimeType: 'image/webp', buffer: fs.readFileSync(path.join(raiz, 'docs', 'assets', 'captura-foto.webp')) },
  ];
  await sw.evaluate(dados => chrome.storage.local.set(dados), { geminiApiKey: 'chave-da-prova' });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/bookreader/bookreader.html`);
  const topo = page.locator('header.foto-topo');
  const reportar = topo.getByRole('button', { name: 'Reportar', exact: true });
  const nomes = await topo.locator('button').evaluateAll(botoes => botoes.map(b => b.textContent.trim()));
  assert.deepStrictEqual(nomes.slice(-2), ['Reportar', 'Voltar ao painel'], 'Reportar fica no topo, antes de Voltar ao painel');

  const vazio = await umCliqueEnvia(page, worker, reportar, 'foto-sem-fotos');
  assert.deepStrictEqual(vazio.publico.fotos, { quantas: 0, itens: [] });
  assert.strictEqual(vazio.publico.tela, 'minerar-foto');
  await page.keyboard.press('Escape');
  passo('Reportar no topo de Minerar de uma foto; sem foto nenhuma o relato diz minerar-foto e zero fotos');

  await page.getByLabel('Livro').fill(LIVRO);
  await page.locator('#foto-arquivo').setInputFiles(fotos);
  const naFila = nome => page.getByRole('list', { name: 'Fotos' }).getByRole('listitem').filter({ hasText: nome });
  await naFila('pagina secreta.jpg').getByText('Falhou').waitFor();
  await naFila('diario.webp').getByText('Lendo…').waitFor();
  await page.screenshot({ path: evidencia('foto-tres-fotos.png') });
  const corpo = await umCliqueEnvia(page, worker, reportar, 'foto-tres-fotos');
  assert.strictEqual(corpo.publico.tela, 'minerar-foto');
  assert.strictEqual(corpo.publico.por, 'lugar-fixo');
  assert.deepStrictEqual(corpo.publico.fotos, {
    quantas: 3,
    itens: [
      { estado: 'lida', codigo: null, tipo: 'image/png', tamanho: fotos[0].buffer.length },
      { estado: 'falhou', codigo: 'FOT-11', tipo: 'image/jpeg', tamanho: fotos[1].buffer.length },
      { estado: null, codigo: null, tipo: 'image/webp', tamanho: fotos[2].buffer.length },
    ],
  });
  const tudo = JSON.stringify(corpo);
  for (const pessoal of ['IMG_0001', 'da-Ana', 'pagina secreta', 'diario', LIVRO, ...FRASES_DA_PAGINA, 'chave-da-prova', ...fotos.map(f => f.buffer.toString('base64').slice(0, 24))]) {
    assert.ok(!tudo.includes(pessoal), `no relato: ${pessoal}`);
  }
  passo('três fotos (uma lida, uma que falhou sem rede, uma lendo): o relato traz quantas, o estado, o código FOT-11, o tipo e o tamanho; sem nome de arquivo, imagem, frases, Livro nem chave');
  await page.keyboard.press('Escape');

  await page.getByLabel('Livro').focus();
  await page.keyboard.press('Alt+KeyR');
  await esperar(500);
  assert.strictEqual(await caixinhaDe(page).count(), 0, 'no campo Livro, Alt+R não abre a caixinha');
  assert.strictEqual(await page.getByLabel('Livro').inputValue(), LIVRO, 'o Livro fica como estava');
  const peloAtalho = await oAtalhoEnvia(page, worker, page.getByRole('heading', { name: 'Minerar de uma foto' }), 'foto-alt-r');
  assert.deepStrictEqual([peloAtalho.publico.tela, peloAtalho.publico.por, peloAtalho.publico.atalhos.reportar], ['minerar-foto', 'atalho', 'Alt+R']);
  assert.deepStrictEqual(peloAtalho.publico.fotos, corpo.publico.fotos);
  passo('Alt+R em Minerar de uma foto (fora do campo Livro): a caixinha abre e o relato diz minerar-foto e atalho, com as mesmas três fotos; dentro do Livro, Alt+R não abre nada');

  soltar();
  await naFila('diario.webp').getByText(/frase/).waitFor();
  await page.close();
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-978-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const conexao = await conexaoQueNaoResponde();
  const context = await abrirOChromium({ pasta, worker, conexao });
  try {
    const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    await boasVindas(context, sw, worker, conexao);
    await minerarDeUmaFoto(context, sw, worker);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await worker.fechar();
    await conexao.cair().catch(() => {});
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
