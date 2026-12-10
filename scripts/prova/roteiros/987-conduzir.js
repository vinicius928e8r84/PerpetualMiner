'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { oBotaoNaBolhaDeVerdade, descrever } = require('./987-bolha');

const DOMINIO = 'relato.perpetualminer.com';
const MEGABYTE = 1024 * 1024;
const AVISOS = { tipo: 'Só imagens PNG, JPEG ou WebP.', tamanho: 'Imagem acima de 5 MB não entra.', quantos: 'Até 3 imagens por relato.' };

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const guardar = (nome, dados) => fs.writeFileSync(evidencia(nome), `${JSON.stringify(dados, null, 2)}\n`);
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function ate(condicao, motivo) {
  for (let tentativa = 0; tentativa < 120; tentativa++) {
    const valor = await condicao();
    if (valor) return valor;
    await esperar(100);
  }
  throw new Error(`não aconteceu: ${motivo}`);
}

function certificadoDeUmDia(pasta) {
  const chave = path.join(pasta, 'chave.pem');
  const certificado = path.join(pasta, 'certificado.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-keyout', chave, '-out', certificado, '-subj', `/CN=${DOMINIO}`], { stdio: 'ignore' });
  return { key: fs.readFileSync(chave), cert: fs.readFileSync(certificado) };
}

async function subirOWorkerComOGitHubFalso(pasta) {
  const { umWorker, REPO_PUBLICO, REPO_PRIVADO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'test', 'falsos.mjs')));
  const worker = umWorker();
  const recebidos = [];
  const servidor = https.createServer(certificadoDeUmDia(pasta), (pedido, resposta) => {
    const pedacos = [];
    pedido.on('data', pedaco => pedacos.push(pedaco));
    pedido.on('end', async () => {
      const corpo = Buffer.concat(pedacos).toString('utf8');
      if (pedido.method === 'POST') recebidos.push(JSON.parse(corpo));
      const saida = await worker.enviar(corpo, { metodo: pedido.method, caminho: pedido.url });
      resposta.writeHead(saida.status, { 'content-type': 'application/json' });
      resposta.end(saida.corpo === null ? '' : JSON.stringify(saida.corpo));
    });
  });
  const ouvir = porta => new Promise(resolve => servidor.listen(porta, '127.0.0.1', resolve));
  await ouvir(0);
  const porta = servidor.address().port;
  const doRepo = repo => worker.github.dosRepos(repo);
  return {
    porta,
    recebidos,
    issues: repo => doRepo(repo).filter(chamada => chamada.metodo === 'POST' && chamada.caminho.endsWith('/issues')),
    arquivos: repo => doRepo(repo).filter(chamada => chamada.metodo === 'PUT'),
    REPO_PUBLICO,
    REPO_PRIVADO,
    cortar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
    devolver: () => ouvir(porta),
  };
}

function servirOPlayer() {
  const servidor = http.createServer((pedido, resposta) => {
    resposta.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    resposta.end(fs.readFileSync(path.join(raiz, 'e2e', 'pages', 'player.html')));
  });
  return new Promise(resolve => servidor.listen(0, '127.0.0.1', () => resolve({
    url: `http://127.0.0.1:${servidor.address().port}/`,
    fechar: () => new Promise(fim => { servidor.close(fim); servidor.closeAllConnections(); }),
  })));
}

const abrirOChromium = ({ pasta, worker }) => chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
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

async function imagem(page, tipo, cor) {
  const base64 = await page.evaluate(async ({ tipo, cor }) => {
    const tela = new OffscreenCanvas(320, 180);
    const pincel = tela.getContext('2d');
    pincel.fillStyle = cor;
    pincel.fillRect(0, 0, 320, 180);
    pincel.fillStyle = '#ffffff';
    pincel.font = 'bold 40px sans-serif';
    pincel.fillText(tipo.split('/')[1].toUpperCase(), 24, 104);
    const bytes = new Uint8Array(await (await tela.convertToBlob({ type: tipo, quality: 0.9 })).arrayBuffer());
    return btoa(String.fromCharCode(...bytes));
  }, { tipo, cor });
  return { name: `imagem.${tipo.split('/')[1]}`, mimeType: tipo, buffer: Buffer.from(base64, 'base64') };
}

const dataUrlDe = ({ mimeType, buffer }) => `data:${mimeType};base64,${buffer.toString('base64')}`;

function caixinhaDe(page) {
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  return {
    caixinha,
    campo: caixinha.getByRole('textbox', { name: 'O que aconteceu?' }),
    anexar: caixinha.getByRole('button', { name: 'Anexar imagem' }),
    dica: caixinha.getByText('colar ou arrastar uma imagem', { exact: true }),
    miniaturas: caixinha.getByRole('img', { name: /^Imagem anexada \d$/ }),
    tirar: n => caixinha.getByRole('button', { name: `Tirar a imagem ${n}` }),
    aviso: caixinha.getByRole('status'),
    enviar: caixinha.getByRole('button', { name: 'Enviar', exact: true }),
  };
}

async function pelaJanelaDeArquivos(page, { anexar }, arquivos) {
  const [seletor] = await Promise.all([page.waitForEvent('filechooser'), anexar.click()]);
  await seletor.setFiles(arquivos);
}

async function transferenciaCom(page, arquivos) {
  return page.evaluateHandle(lista => {
    const transferencia = new DataTransfer();
    for (const { name, tipo, base64 } of lista) transferencia.items.add(new File([Uint8Array.from(atob(base64), letra => letra.charCodeAt(0))], name, { type: tipo }));
    return transferencia;
  }, arquivos.map(({ name, mimeType, buffer }) => ({ name, tipo: mimeType, base64: buffer.toString('base64') })));
}

async function colar(page, { campo }, arquivos) {
  const transferencia = await transferenciaCom(page, arquivos);
  await campo.evaluate((no, clipboardData) => no.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })), transferencia);
}

async function arrastar(page, { caixinha }, arquivos, foto) {
  const dataTransfer = await transferenciaCom(page, arquivos);
  await caixinha.dispatchEvent('dragenter', { dataTransfer });
  await caixinha.dispatchEvent('dragover', { dataTransfer });
  await ate(async () => /relato--soltar/.test(await caixinha.getAttribute('class')), 'o contorno de soltar');
  await foto();
  await caixinha.dispatchEvent('drop', { dataTransfer });
}

const contar = async (localizador, n, motivo) => ate(async () => (await localizador.count()) === n, `${motivo}: ${n}`);

async function enviarEReceber(page, caixa, worker) {
  const antes = worker.recebidos.length;
  await caixa.enviar.click();
  await ate(async () => (await caixa.caixinha.count()) === 0, 'a caixinha fechou');
  await ate(() => worker.recebidos.length === antes + 1, 'o relato chegou ao Worker');
  return worker.recebidos.at(-1);
}

function soNoPrivado(worker, corpo, anexos, nome) {
  guardar(`${nome}.json`, { ...corpo, privado: { ...corpo.privado, anexos: corpo.privado.anexos?.map(anexo => `${anexo.slice(0, 40)}… (${anexo.length} caracteres)`) } });
  assert.deepStrictEqual(corpo.privado.anexos, anexos.map(dataUrlDe), 'os anexos vão em privado.anexos, na ordem');
  assert.ok(!JSON.stringify(corpo.publico).includes('data:'), 'nenhuma imagem na parte pública');
  const publica = worker.issues(worker.REPO_PUBLICO).at(-1).corpo.body;
  const privada = worker.issues(worker.REPO_PRIVADO).at(-1).corpo.body;
  fs.writeFileSync(evidencia(`${nome}-issue-publica.md`), publica);
  fs.writeFileSync(evidencia(`${nome}-issue-privada.md`), privada);
  const rotulo = anexos.length === 1 ? '1 imagem anexada' : `${anexos.length} imagens anexadas`;
  assert.ok(publica.includes(rotulo), `a issue pública diz "${rotulo}"`);
  assert.ok(!publica.includes('base64') && !publica.includes('anexo-'), 'a issue pública não tem as imagens nem os arquivos');
  const arquivos = worker.arquivos(worker.REPO_PRIVADO).filter(chamada => /\/anexo-\d\.\w+$/.test(chamada.caminho)).slice(-anexos.length);
  assert.deepStrictEqual(arquivos.map(chamada => chamada.corpo.content), anexos.map(({ buffer }) => buffer.toString('base64')), 'cada anexo virou um arquivo do repo privado, byte a byte');
  assert.strictEqual(worker.arquivos(worker.REPO_PUBLICO).length, 0, 'nenhum arquivo no repo público');
  return arquivos.map(chamada => chamada.caminho.split('/').pop());
}

async function prepararAExtensao(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
  const fila = async () => ((await sw.evaluate(() => chrome.storage.local.get('pm_relatos_guardados'))).pm_relatos_guardados?.relatos ?? []);
  return { sw, fila, url: caminho => `chrome-extension://${new URL(sw.url()).host}/${caminho}` };
}

async function noPainel(page, ext, worker) {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(ext.url('painel/painel.html#frases'));
  const caixa = caixinhaDe(page);
  await page.getByRole('button', { name: /Reportar bug/ }).click();
  await caixa.caixinha.waitFor();
  const campoEmCima = (await caixa.campo.boundingBox()).y;
  const botao = await caixa.anexar.boundingBox();
  assert.ok(botao.y > campoEmCima, 'o botão fica abaixo do campo');
  assert.ok(await caixa.dica.isVisible(), 'a linha "colar ou arrastar uma imagem"');
  await page.screenshot({ path: evidencia('1-caixinha-com-o-botao.png') });
  passo('a caixinha do Painel tem "Anexar imagem", com o ícone, e a linha "colar ou arrastar uma imagem" abaixo do campo');

  const [png, jpeg, webp, outra] = [await imagem(page, 'image/png', '#c0392b'), await imagem(page, 'image/jpeg', '#2e86c1'), await imagem(page, 'image/webp', '#27ae60'), await imagem(page, 'image/png', '#8e44ad')];
  await caixa.campo.fill('A legenda some no meio da frase.');
  await pelaJanelaDeArquivos(page, caixa, [png]);
  await contar(caixa.miniaturas, 1, 'miniaturas depois do botão');
  await colar(page, caixa, [jpeg]);
  await contar(caixa.miniaturas, 2, 'miniaturas depois de colar');
  await arrastar(page, caixa, [webp], () => page.screenshot({ path: evidencia('2-arrastando-sobre-a-caixinha.png') }));
  await contar(caixa.miniaturas, 3, 'miniaturas depois de arrastar');
  await page.screenshot({ path: evidencia('3-tres-miniaturas.png') });
  passo('o botão (janela de arquivos), colar (Ctrl+V) e arrastar anexam: três miniaturas com o x, e o contorno tracejado enquanto a imagem está sobre a caixinha');

  await colar(page, caixa, [outra]);
  await ate(async () => (await caixa.aviso.textContent()) === AVISOS.quantos, 'o aviso da 4ª imagem');
  const gif = { name: 'animacao.gif', mimeType: 'image/gif', buffer: Buffer.from('R0lGODlhAQABAAAAACw=', 'base64') };
  await pelaJanelaDeArquivos(page, caixa, [gif]);
  await ate(async () => (await caixa.aviso.textContent()) === AVISOS.quantos || (await caixa.aviso.textContent()) === AVISOS.tipo, 'o aviso do GIF');
  await contar(caixa.miniaturas, 3, 'nenhuma entrou');
  await page.screenshot({ path: evidencia('4-aviso-da-quarta.png') });
  passo('a 4ª imagem não entra e a caixinha diz "Até 3 imagens por relato."');

  await caixa.tirar(2).click();
  await contar(caixa.miniaturas, 2, 'miniaturas depois do x');
  assert.ok(await caixa.tirar(2).evaluate(no => no === document.activeElement), 'o foco vai ao próximo x');
  const fingida = { name: 'nao-e-imagem.png', mimeType: 'image/png', buffer: Buffer.from('isto é texto, não PNG') };
  await colar(page, caixa, [gif]);
  await ate(async () => (await caixa.aviso.textContent()) === AVISOS.tipo, 'o aviso do GIF');
  await pelaJanelaDeArquivos(page, caixa, [fingida]);
  await ate(async () => (await caixa.aviso.textContent()) === AVISOS.tipo, 'o aviso do PNG fingido');
  const grande = { name: 'grande.png', mimeType: 'image/png', buffer: Buffer.concat([png.buffer, Buffer.alloc(5 * MEGABYTE)]) };
  await pelaJanelaDeArquivos(page, caixa, [grande]);
  await ate(async () => (await caixa.aviso.textContent()) === AVISOS.tamanho, 'o aviso dos 5 MB');
  await contar(caixa.miniaturas, 2, 'nenhuma entrou');
  await page.screenshot({ path: evidencia('5-aviso-de-5-mb.png') });
  passo('o x tira a imagem 2 (o foco vai ao próximo x); um GIF e um texto com nome .png dizem "Só imagens PNG, JPEG ou WebP.", uma imagem acima de 5 MB diz "Imagem acima de 5 MB não entra.", e nada disso entra');

  assert.ok(await caixa.enviar.isEnabled(), 'o aviso não bloqueia o Enviar');
  const corpo = await enviarEReceber(page, caixa, worker);
  const nomes = soNoPrivado(worker, corpo, [png, webp], 'relato-do-painel');
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).last().waitFor();
  passo(`Enviar com o aviso na tela: o Worker (código real, GitHub falso) recebeu as 2 imagens em privado.anexos, gravou ${nomes.join(' e ')} no repo privado, e a issue pública diz só "2 imagens anexadas"`);
}

async function semInternet(page, ext, worker) {
  await worker.cortar();
  await page.goto(ext.url('painel/painel.html#frases'));
  const caixa = caixinhaDe(page);
  await page.getByRole('button', { name: /Reportar bug/ }).click();
  await caixa.caixinha.waitFor();
  const jpeg = await imagem(page, 'image/jpeg', '#d35400');
  await caixa.campo.fill('Sem rede, com uma imagem.');
  await colar(page, caixa, [jpeg]);
  await contar(caixa.miniaturas, 1, 'a miniatura');
  await caixa.enviar.click();
  await page.locator('.veio-toast', { hasText: 'Relato guardado. Sai sozinho quando a internet voltar.' }).waitFor();
  const guardados = await ate(async () => { const fila = await ext.fila(); return fila.length === 1 && fila; }, 'o relato na fila');
  assert.deepStrictEqual(guardados[0].corpo.privado.anexos, [dataUrlDe(jpeg)], 'a fila guarda o anexo com o relato');
  await page.screenshot({ path: evidencia('6-guardado-sem-internet.png') });
  passo('sem internet o relato com a imagem fica em pm_relatos_guardados, com o anexo');

  await worker.devolver();
  const antes = worker.recebidos.length;
  await page.locator('#relato-faixa').getByRole('button', { name: 'Tentar agora' }).click();
  await ate(() => worker.recebidos.length === antes + 1, 'o relato guardado chegou');
  await ate(async () => (await ext.fila()).length === 0, 'a fila esvaziou');
  soNoPrivado(worker, worker.recebidos.at(-1), [jpeg], 'relato-da-fila');
  passo('a internet voltou, Tentar agora: o relato guardado saiu com a imagem, que foi ao repo privado ("1 imagem anexada" na pública)');
}

async function noVideo(page, worker, player) {
  await page.goto(player.url);
  const caixa = caixinhaDe(page);
  const botaoDeMinerar = page.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true });
  await botaoDeMinerar.waitFor();
  await botaoDeMinerar.hover();
  await page.locator('perpetualminer-overlay .pm-fixo').click();
  await caixa.caixinha.waitFor();
  const png = await imagem(page, 'image/png', '#16a085');
  await arrastar(page, caixa, [png], async () => {});
  await contar(caixa.miniaturas, 1, 'a miniatura no player');
  await page.screenshot({ path: evidencia('7-no-video.png') });
  const corpo = await enviarEReceber(page, caixa, worker);
  assert.strictEqual(corpo.publico.tela, 'overlay');
  soNoPrivado(worker, corpo, [png], 'relato-do-video');
  passo('no vídeo, a caixinha do player anexa (arrastar) e a imagem chega ao repo privado');
}

async function noPopup(page, ext, worker) {
  await page.setViewportSize({ width: 340, height: 600 });
  await page.goto(ext.url('popup/popup.html'));
  const caixa = caixinhaDe(page);
  await page.getByRole('banner').getByRole('button', { name: 'Reportar' }).click();
  await caixa.caixinha.waitFor();
  const webp = await imagem(page, 'image/webp', '#7f8c8d');
  await pelaJanelaDeArquivos(page, caixa, [webp]);
  await contar(caixa.miniaturas, 1, 'a miniatura no popup');
  const fim = await caixa.caixinha.boundingBox();
  assert.ok(fim.y + fim.height <= 600, 'a caixinha com a miniatura cabe em 340×600');
  await page.screenshot({ path: evidencia('8-no-popup.png') });
  const corpo = await enviarEReceber(page, caixa, worker);
  assert.strictEqual(corpo.publico.tela, 'popup');
  soNoPrivado(worker, corpo, [webp], 'relato-do-popup');
  passo('no popup (340×600), a caixinha anexa e cabe; a imagem chega ao repo privado');
}

async function emMinerarDeUmaFoto(page, ext, worker) {
  await ext.sw.evaluate(() => chrome.storage.local.set({ geminiApiKey: 'chave-da-prova' }));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(ext.url('bookreader/bookreader.html'));
  const caixa = caixinhaDe(page);
  await page.locator('header.foto-topo').getByRole('button', { name: 'Reportar', exact: true }).click();
  await caixa.caixinha.waitFor();
  const jpeg = await imagem(page, 'image/jpeg', '#b9770e');
  await arrastar(page, caixa, [jpeg], async () => {});
  await contar(caixa.miniaturas, 1, 'a miniatura em Minerar de uma foto');
  await page.screenshot({ path: evidencia('8b-em-minerar-de-uma-foto.png') });
  const fotos = page.getByRole('list', { name: 'Fotos' }).getByRole('listitem');
  assert.strictEqual(await fotos.count(), 0, 'a imagem solta na caixinha não entra na fila de fotos');
  const corpo = await enviarEReceber(page, caixa, worker);
  assert.strictEqual(corpo.publico.tela, 'minerar-foto');
  assert.strictEqual(await fotos.count(), 0, 'nem depois de enviar');
  soNoPrivado(worker, corpo, [jpeg], 'relato-da-foto');
  passo('em Minerar de uma foto, a imagem solta na caixinha vira anexo (não entra na fila de fotos) e chega ao repo privado');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-987-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subirOWorkerComOGitHubFalso(pasta);
  const player = await servirOPlayer();
  const context = await abrirOChromium({ pasta, worker });
  try {
    const ext = await prepararAExtensao(context);
    const page = await context.newPage();
    await noPainel(page, ext, worker);
    await semInternet(page, ext, worker);
    await noVideo(page, worker, player);
    await noPopup(page, ext, worker);
    await emMinerarDeUmaFoto(page, ext, worker);
    await context.close();
    passo(descrever(await oBotaoNaBolhaDeVerdade({ pasta, worker, dominio: DOMINIO, evidencia })));
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await player.fechar();
    await worker.cortar().catch(() => {});
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
