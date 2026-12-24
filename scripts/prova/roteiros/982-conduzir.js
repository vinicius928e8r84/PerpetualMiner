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

const LEGENDA = 'The quiet harbor woke before the gulls did.';
const ESTILO = `<style>body{margin:0;background:#111;color:#eee;font-family:sans-serif}.player{position:relative;width:640px;height:360px;margin:24px}
video{width:640px;height:360px;background:#000;display:block}.janela{position:absolute;left:0;right:0;bottom:36px;text-align:center}
.texto{color:#fff;font-size:22px;background:rgba(0,0,0,.6);padding:2px 8px}input{margin:24px;width:400px}</style>`;
const PAGINAS = {
  '/player.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Player de prova</title>${ESTILO}</head>
<body><div class="player"><video muted></video><div class="janela"><span class="texto" id="legenda">${LEGENDA}</span></div></div>
<input id="campo" aria-label="Comentário"></body></html>`,
  '/sem-video.html': `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Sem vídeo</title>${ESTILO}</head>
<body><h1>Nothing to watch here</h1><input id="campo" aria-label="Busca"></body></html>`,
};
const TELAS_DA_BOAS_VINDAS = ['abertura', 'minerar', 'atalho', 'conta', 'anki', 'ia', 'automatica', 'nivel', 'chave', 'envio', 'pronto'];
const AREAS_DO_PAINEL = ['frases', 'anki/custos', 'anki/baralhos', 'anki/vocabulario', 'anki/ajustes', 'configuracoes'];

const passo = texto => console.log(`ok: ${texto}`);
const esperar = ms => new Promise(fim => setTimeout(fim, ms));

function subirAsPaginas() {
  const servidor = http.createServer((pedido, resposta) => {
    const pagina = PAGINAS[new URL(pedido.url, 'http://x').pathname];
    resposta.writeHead(pagina ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    resposta.end(pagina || '');
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    url: caminho => `http://127.0.0.1:${servidor.address().port}${caminho}`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

function abrirOChromium({ pasta, worker }) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    viewport: { width: 1100, height: 720 },
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
      '--ignore-certificate-errors',
      '--no-proxy-server',
    ],
  });
}

const caixinhaDe = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const enviarDe = page => caixinhaDe(page).getByRole('button', { name: 'Enviar', exact: true });

async function foto(page, nome) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) });
}

function guardar(nome, corpo) {
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), `${JSON.stringify(corpo, null, 2)}\n`);
}

async function receber(worker, quantos) {
  for (let i = 0; i < 50 && worker.relatos().length < quantos; i += 1) await esperar(100);
  assert.strictEqual(worker.relatos().length, quantos, `o Worker devia ter ${quantos} relato(s)`);
  return worker.relatos()[quantos - 1].corpo;
}

async function conferirNoEsquemaDoWorker(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  const aceito = validar(corpo, ESQUEMA_DO_RELATO);
  const { mime, base64 } = aceito.privado.captura;
  aceito.privado.captura = `data:${mime};base64,${base64}`;
  assert.deepStrictEqual(aceito, corpo, 'o Worker aceita o relato sem tirar nenhum campo');
}

async function nenhumaCaixinhaDepoisDe(page, acao) {
  await acao();
  await page.waitForTimeout(500);
  assert.strictEqual(await caixinhaDe(page).count(), 0, 'nenhuma caixinha abriu');
}

async function apertarNoCorpo(page, teclas) {
  await page.mouse.click(5, 5);
  await page.keyboard.press(teclas);
}

async function textoDesenhado(page) {
  return page.evaluate(() => {
    const ATRIBUTOS = ['title', 'aria-label', 'placeholder', 'alt'];
    const elementos = raiz => [...raiz.querySelectorAll('*')].flatMap(el => [el, ...(el.shadowRoot ? elementos(el.shadowRoot) : [])]);
    const desenhados = elementos(document).filter(el => !['SCRIPT', 'STYLE'].includes(el.tagName) && el.checkVisibility({ visibilityProperty: true }));
    return desenhados.flatMap(el => [
      ...ATRIBUTOS.map(atributo => el.getAttribute(atributo)),
      ...[...el.childNodes].filter(filho => filho.nodeType === Node.TEXT_NODE).map(filho => filho.textContent),
    ]).filter(Boolean).join('\n');
  });
}

async function abrirOPlayer(context, paginas) {
  const page = await context.newPage();
  await page.goto(paginas.url('/player.html'));
  const botao = page.getByRole('button', { name: /^Minerar legenda/ });
  await botao.waitFor({ timeout: 8000 }).catch(async () => {
    await page.reload();
    await botao.waitFor();
  });
  return page;
}

async function noVideo(context, paginas, worker) {
  const page = await abrirOPlayer(context, paginas);
  await apertarNoCorpo(page, 'Alt+KeyR');
  await caixinhaDe(page).waitFor();
  assert.ok(await page.locator('perpetualminer-overlay').evaluate(host => Boolean(host.shadowRoot.querySelector('[role="dialog"]'))), 'a caixinha é a do overlay, dentro do player');
  await foto(page, '1-video-alt-r-abre-a-caixinha.png');
  await enviarDe(page).click();
  const corpo = await receber(worker, 1);
  await conferirNoEsquemaDoWorker(corpo);
  guardar('relato-video-atalho.json', corpo);
  assert.strictEqual(corpo.publico.tela, 'overlay');
  assert.strictEqual(corpo.publico.por, 'atalho');
  assert.strictEqual(corpo.publico.atalhos.reportar, 'Alt+R');
  assert.strictEqual(corpo.publico.video.haVideo, true);
  passo('no vídeo, Alt+R de verdade abre a caixinha do overlay e o relato chega ao Worker com por "atalho" e atalhos.reportar "Alt+R"');
  return page;
}

async function campoRecebeAltRInteiro(page, nome) {
  await page.evaluate(() => {
    window.__teclas = [];
    document.querySelector('#campo').addEventListener('keydown', evento => window.__teclas.push({ codigo: evento.code, impedida: evento.defaultPrevented }));
  });
  await page.locator('#campo').focus();
  await nenhumaCaixinhaDepoisDe(page, () => page.keyboard.press('Alt+KeyR'));
  assert.deepStrictEqual(await page.evaluate(() => window.__teclas.filter(t => t.codigo === 'KeyR')), [{ codigo: 'KeyR', impedida: false }], `o campo ${nome} recebe Alt+R inteiro`);
  passo(`num campo de texto do site ${nome}, Alt+R chega ao site e não abre nada`);
}

async function foraDoCampoSemVideo(page) {
  await page.evaluate(() => {
    window.__impedida = null;
    window.addEventListener('keydown', evento => { if (evento.code === 'KeyR') window.__impedida = evento.defaultPrevented; });
  });
  await nenhumaCaixinhaDepoisDe(page, () => apertarNoCorpo(page, 'Alt+KeyR'));
  assert.strictEqual(await page.evaluate(() => window.__impedida), false, 'na página sem vídeo a tecla não é impedida');
  passo('na página sem vídeo e sem nada da extensão aberto, Alt+R fora de campo também chega ao site');
}

async function naoEngoleNoCampo(context, paginas, player) {
  await campoRecebeAltRInteiro(player, 'ao lado do vídeo');
  const semVideo = await context.newPage();
  await semVideo.goto(paginas.url('/sem-video.html'));
  await campoRecebeAltRInteiro(semVideo, 'na página sem vídeo');
  await foraDoCampoSemVideo(semVideo);
  await semVideo.close();
}

async function noPainelENaBoasVindas(context, extensao, worker) {
  const page = await context.newPage();
  const casos = [
    { nome: 'painel-anki-ajustes', endereco: '#anki/ajustes', tela: 'painel/anki/ajustes', foto: '2-painel-alt-r-abre-a-caixinha.png', pronto: page.getByRole('button', { name: /Reportar bug/ }) },
    { nome: 'boas-vindas', endereco: '#boas-vindas', tela: 'boas-vindas/passo-0', foto: '3-boas-vindas-alt-r-abre-a-caixinha.png', pronto: page.locator('#boas-vindas') },
  ];
  let recebidos = 1;
  for (const caso of casos) {
    await page.goto(`${extensao}/painel/painel.html${caso.endereco}`);
    await caso.pronto.waitFor();
    await apertarNoCorpo(page, 'Alt+KeyR');
    await caixinhaDe(page).waitFor();
    await foto(page, caso.foto);
    await page.keyboard.press('Alt+KeyR');
    await page.waitForTimeout(500);
    assert.strictEqual(await caixinhaDe(page).count(), 1, 'um segundo Alt+R não abre outra caixinha');
    await enviarDe(page).click();
    recebidos += 1;
    const corpo = await receber(worker, recebidos);
    await conferirNoEsquemaDoWorker(corpo);
    guardar(`relato-${caso.nome}-atalho.json`, corpo);
    assert.strictEqual(corpo.publico.por, 'atalho');
    assert.strictEqual(corpo.publico.tela, caso.tela);
    passo(`em ${caso.nome}, Alt+R abre a caixinha (um segundo Alt+R não abre outra) e o relato diz por "atalho" e a tela ${caso.tela}`);
  }
  await page.close();
  return recebidos;
}

async function emConfiguracoes(context, extensao, paginas, lerStorage) {
  const page = await context.newPage();
  await page.goto(`${extensao}/painel/painel.html#configuracoes/atalhos`);
  const card = page.locator('#cfg-atalhos');
  const linha = nome => card.getByRole('group', { name: nome });
  const tecla = nome => linha(nome).locator('kbd, .cfg-gravando');
  await tecla('Reportar').waitFor();
  assert.strictEqual(await tecla('Reportar').textContent(), 'Alt+R');
  await foto(page, '4-configuracoes-reportar-alt-r.png');
  passo('Configurações > Atalhos tem a linha "Reportar" com Alt+R');

  await linha('Reportar').getByRole('button', { name: 'Gravar atalho' }).click();
  await page.keyboard.press('Alt+KeyS');
  const aviso = linha('Reportar').getByRole('alert');
  await aviso.waitFor();
  assert.strictEqual(await aviso.textContent(), 'Esse atalho já é do Minerar. Grave outro.');
  await foto(page, '5-conflito-com-minerar-legenda.png');
  await page.keyboard.press('Control+Shift+KeyB');
  await page.waitForFunction(() => document.querySelector('#cfg-atalhos')?.textContent.includes('Ctrl+Shift+B'));
  assert.strictEqual((await lerStorage('pm_atalho_reportar')).label, 'Ctrl+Shift+B');
  passo('Alt+S para o Reportar é recusado com "Esse atalho já é do Minerar. Grave outro."; Ctrl+Shift+B grava em pm_atalho_reportar');

  await linha('Minerar').getByRole('button', { name: 'Gravar atalho' }).click();
  await page.keyboard.press('Control+Shift+KeyB');
  await linha('Minerar').getByRole('alert').waitFor();
  assert.strictEqual(await linha('Minerar').getByRole('alert').textContent(), 'Esse atalho já é do Reportar. Grave outro.');
  await page.keyboard.press('Escape');
  passo('a tecla do Reportar gravada para Minerar é recusada com "Esse atalho já é do Reportar. Grave outro."');

  const player = await abrirOPlayer(context, paginas);
  await nenhumaCaixinhaDepoisDe(player, () => apertarNoCorpo(player, 'Alt+KeyR'));
  await player.keyboard.press('Control+Shift+KeyB');
  await caixinhaDe(player).waitFor();
  await foto(player, '6-video-ctrl-shift-b-abre-a-caixinha.png');
  await player.close();
  passo('no player aberto depois, Alt+R já não abre e Ctrl+Shift+B abre a caixinha, sem recarregar a extensão');

  await card.getByRole('button', { name: 'Restaurar atalhos padrão' }).click();
  for (let i = 0; i < 30 && await tecla('Reportar').textContent() !== 'Alt+R'; i += 1) await esperar(100);
  assert.strictEqual(await tecla('Reportar').textContent(), 'Alt+R');
  assert.strictEqual((await lerStorage('pm_atalho_reportar')).label, 'Alt+R');
  await foto(page, '7-restaurado-alt-r.png');
  passo('Restaurar atalhos padrão volta o Reportar a Alt+R');
  await page.close();
}

async function comMinerarLegendaJaEmAltR(context, extensao, paginas, storage) {
  const altR = { type: 'keyboard', button: null, code: 'KeyR', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+R' };
  await storage.gravar({ pm_atalho_legenda: altR });
  const frasesGuardadas = async () => (await storage.ler('frases')) ?? [];
  const antes = (await frasesGuardadas()).length;
  const player = await abrirOPlayer(context, paginas);
  await nenhumaCaixinhaDepoisDe(player, () => apertarNoCorpo(player, 'Alt+KeyR'));
  for (let i = 0; i < 30 && (await frasesGuardadas()).length === antes; i += 1) await esperar(100);
  const frases = await frasesGuardadas();
  assert.strictEqual(frases.length, antes + 1, 'Alt+R minerou uma frase');
  assert.ok(frases.some(frase => frase.texto === LEGENDA), 'a frase minerada é a legenda do player');
  await foto(player, '8-legenda-em-alt-r-minera.png');
  await player.close();
  passo('com Minerar já gravado em Alt+R, Alt+R no player minera a legenda e não abre a caixinha');

  const page = await context.newPage();
  await page.goto(`${extensao}/painel/painel.html#configuracoes/atalhos`);
  const aviso = page.locator('#cfg-atalhos').getByRole('group', { name: 'Reportar' }).getByRole('alert');
  await aviso.waitFor();
  assert.strictEqual(await aviso.textContent(), 'Esse atalho também é do Minerar, que fica com ele. Grave outro.');
  await foto(page, '9-configuracoes-avisa-o-reportar-tomado.png');
  await page.close();
  passo('Configurações > Atalhos avisa na linha Reportar: "Esse atalho também é do Minerar, que fica com ele. Grave outro."');
  await storage.gravar({ pm_atalho_legenda: { ...altR, code: 'KeyS', label: 'Alt+S' } });
}

async function semAltREscrito(context, extensao, paginas) {
  const page = await context.newPage();
  const telas = [
    ...AREAS_DO_PAINEL.map(area => `${extensao}/painel/painel.html#${area}`),
    ...TELAS_DA_BOAS_VINDAS.map(tela => `${extensao}/painel/painel.html#boas-vindas/${tela}`),
    `${extensao}/popup/popup.html`,
    `${extensao}/bookreader/bookreader.html`,
    paginas.url('/player.html'),
  ];
  for (const tela of telas) {
    await page.goto(tela);
    await page.waitForTimeout(600);
    assert.ok(!(await textoDesenhado(page)).includes('Alt+R'), `Alt+R não aparece escrito em ${tela}`);
  }
  await page.goto(`${extensao}/painel/painel.html#configuracoes/atalhos`);
  await page.locator('#cfg-atalhos').getByRole('group', { name: 'Reportar' }).locator('kbd').waitFor();
  assert.ok((await textoDesenhado(page)).includes('Alt+R'), 'a busca acha o Alt+R onde ele está escrito');
  passo(`"Alt+R" não aparece escrito em nenhuma das ${telas.length} telas (Painel, cada tela da Boas-vindas, popup, Minerar de uma foto, vídeo), só em Configurações > Atalhos`);
  await page.close();
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-982-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const paginas = await subirAsPaginas();
  const context = await abrirOChromium({ pasta, worker });
  try {
    const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const extensao = `chrome-extension://${new URL(sw.url()).host}`;
    const lerStorage = chave => sw.evaluate(nome => chrome.storage.local.get(nome).then(dados => dados[nome]), chave);
    const storage = { ler: lerStorage, gravar: dados => sw.evaluate(novos => chrome.storage.local.set(novos), dados) };
    await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
    console.log(`extensão: ${extensao}`);

    const player = await noVideo(context, paginas, worker);
    await naoEngoleNoCampo(context, paginas, player);
    await player.close();
    await noPainelENaBoasVindas(context, extensao, worker);
    await emConfiguracoes(context, extensao, paginas, lerStorage);
    await comMinerarLegendaJaEmAltR(context, extensao, paginas, storage);
    await semAltREscrito(context, extensao, paginas);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await paginas.fechar();
    await worker.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
