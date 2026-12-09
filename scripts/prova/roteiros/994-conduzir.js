'use strict';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./994-worker-simulado');

const ARQUIVO_DA_VOZ = 'lib/voz/texto.js';
const QUEBRA = "setTimeout(() => globalThis.PerpetualMiner.textoDaVoz(%ID%), 0)";
const EMAIL_NA_MENSAGEM = 'ana.souza@example.com';

const passo = texto => console.log(`ok: ${texto}`);
const quebrar = (id = 'XXX-00') => QUEBRA.replace('%ID%', JSON.stringify(id));

function servirAPaginaDeTeste() {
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
  permissions: ['clipboard-read', 'clipboard-write'],
  args: [
    `--disable-extensions-except=${raiz}`,
    `--load-extension=${raiz}`,
    `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
});

async function prepararAExtensao(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  const id = new URL(sw.url()).host;
  const ler = chaves => sw.evaluate(c => chrome.storage.local.get(c), chaves);
  const anel = async () => ((await ler(['pm_log_erros'])).pm_log_erros || []);
  const trilha = async () => ((await ler(['pm_log_trilha'])).pm_log_trilha || []).map(item => `${item.tipo} ${item.codigo}`);
  const esperar = async (descricao, lerValor, confere) => {
    const limite = Date.now() + 8000;
    let valor;
    while (Date.now() < limite) {
      valor = await lerValor();
      if (confere(valor)) return valor;
      await new Promise(fim => setTimeout(fim, 150));
    }
    throw new Error(`${descricao}: ${JSON.stringify(valor)}`);
  };
  await sw.evaluate(() => chrome.storage.local.set({ pm_relato_consentido: true }));
  return { sw, id, ler, anel, trilha, esperar, url: caminho => `chrome-extension://${id}/${caminho}` };
}

async function errosDosContextosDaExtensao(context, ext) {
  const painel = await context.newPage();
  await painel.goto(ext.url('painel/painel.html#frases'));
  await painel.evaluate(quebrar());
  const [erro] = await ext.esperar('o erro do Painel', ext.anel, anel => anel.length === 1);
  assert.deepStrictEqual([erro.contexto, erro.nome, erro.arquivo], ['painel', 'Error', ARQUIVO_DA_VOZ]);
  assert.ok(Number.isInteger(erro.linha) && erro.linha > 0, 'a linha do pacote');
  assert.match(erro.id, /^e-[0-9a-f]{4}$/);
  passo(`o erro do Painel entrou no anel com contexto, arquivo e linha (${erro.arquivo}:${erro.linha}, ${erro.id})`);

  await ext.sw.evaluate(quebrar());
  const popup = await context.newPage();
  await popup.goto(ext.url('popup/popup.html'));
  await popup.evaluate(quebrar());
  const foto = await context.newPage();
  await foto.goto(ext.url('bookreader/bookreader.html'));
  await foto.evaluate(quebrar());
  const anel = await ext.esperar('os erros dos outros contextos', ext.anel, lista => lista.length === 4);
  assert.deepStrictEqual(anel.map(item => item.contexto).sort(), ['foto', 'painel', 'popup', 'service-worker']);
  assert.ok(anel.every(item => item.arquivo === ARQUIVO_DA_VOZ), 'todos com o arquivo do pacote');
  passo('o service worker, o popup e o Minerar de uma foto entraram no anel, cada um com o seu contexto');
  await Promise.all([popup.close(), foto.close()]);
  return painel;
}

async function errosDaPaginaNaoEntram(context, ext, paginaDeTeste) {
  const pagina = await context.newPage();
  await pagina.goto(paginaDeTeste.url);
  await pagina.getByRole('button', { name: 'Minerar legenda (Alt+S)', exact: true }).waitFor();
  const antes = await ext.anel();
  await pagina.evaluate(() => {
    setTimeout(() => { throw new TypeError('quebra do site'); }, 0);
    Promise.reject(new Error('promessa do site'));
  });
  await pagina.waitForTimeout(1500);
  assert.deepStrictEqual(await ext.anel(), antes, 'o erro lançado pela página não entra no anel');
  passo('o erro e a promessa recusada lançados pela página de teste não entraram no anel');
  return pagina;
}

async function mineracaoFalhaNaTrilha(pagina, ext) {
  await ext.sw.evaluate(() => {
    const original = chrome.storage.local.set.bind(chrome.storage.local);
    chrome.storage.local.set = (valores, ...resto) => {
      if ('frases' in valores) throw new Error('QUOTA_BYTES quota exceeded');
      return original(valores, ...resto);
    };
  });
  await pagina.keyboard.press('Alt+KeyS');
  await pagina.getByRole('status').filter({ hasText: 'Não deu para minerar' }).waitFor();
  const trilha = await ext.esperar('a trilha da mineração', ext.trilha, passos => passos.includes('acao MINERAR falhou') && passos.includes('mensagem MIN-03'));
  passo(`minerar com a gravação recusada mostrou MIN-03 e deixou a trilha: ${trilha.slice(-3).join(' | ')}`);
}

async function erroRepetidoSoma(painel, ext) {
  const antes = (await ext.anel()).length;
  for (let vez = 0; vez < 2; vez += 1) {
    await painel.evaluate(quebrar());
    await painel.waitForTimeout(500);
  }
  const anel = await ext.esperar('o erro repetido', ext.anel, lista => lista.find(item => item.contexto === 'painel')?.vezes === 3);
  assert.strictEqual(anel.length, antes, 'o mesmo erro não ocupa mais lugares');
  passo('o mesmo erro do Painel repetido somou em "vezes" (3) sem ocupar mais lugares');
}

async function relatoLevaOLog(painel, ext, worker) {
  await painel.evaluate(quebrar(EMAIL_NA_MENSAGEM));
  await ext.esperar('o erro com a mensagem', ext.anel, lista => lista.some(item => item.mensagem.includes(EMAIL_NA_MENSAGEM)));
  const ultimo = (await ext.anel()).at(-1);
  await painel.getByRole('button', { name: /Reportar bug/ }).click();
  await painel.getByRole('dialog', { name: 'Reportar um problema' }).getByRole('button', { name: 'Enviar', exact: true }).click();
  await painel.locator('.veio-toast', { hasText: 'Relato enviado' }).waitFor();
  await painel.screenshot({ path: path.join(process.env.EVIDENCIAS, 'relato-enviado.png') });
  const [{ corpo }, ...resto] = worker.relatos();
  assert.strictEqual(resto.length, 0, 'um só relato chegou');
  fs.writeFileSync(path.join(process.env.EVIDENCIAS, 'relato-recebido.json'), `${JSON.stringify(corpo, null, 2)}\n`);

  assert.strictEqual(corpo.publico.idDoUltimoErro, ultimo.id);
  assert.ok(corpo.publico.erros.length >= 4 && corpo.publico.erros.every(erro => erro.arquivo && erro.linha && erro.contexto && erro.nome));
  assert.ok(!JSON.stringify(corpo.publico).includes('Texto fora do cat'), 'a parte pública não leva mensagem');
  assert.ok(!JSON.stringify(corpo).includes(EMAIL_NA_MENSAGEM), 'o e-mail da mensagem não chega ao Worker');
  assert.strictEqual(corpo.privado.mensagensDosErros.length, corpo.publico.erros.length);
  assert.ok(corpo.privado.mensagensDosErros.at(-1).includes('Texto fora do cat'), 'a mensagem filtrada vai na parte privada');
  const trilha = corpo.publico.trilha.map(item => [item.tipo, item.codigo, item.resultado].filter(Boolean).join(' '));
  assert.ok(trilha.includes('acao MINERAR falhou') && trilha.includes('mensagem MIN-03') && trilha.includes('tela painel/frases'), `a trilha do relato: ${trilha}`);
  passo(`o Worker simulado recebeu o anel (${corpo.publico.erros.length} erros) sem mensagem, idDoUltimoErro ${ultimo.id}, a trilha (${trilha.length} passos) e as mensagens filtradas só na parte privada`);
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-994-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const paginaDeTeste = await servirAPaginaDeTeste();
  const context = await abrirOChromium({ pasta, worker });
  try {
    const ext = await prepararAExtensao(context);
    const painel = await errosDosContextosDaExtensao(context, ext);
    const pagina = await errosDaPaginaNaoEntram(context, ext, paginaDeTeste);
    await mineracaoFalhaNaTrilha(pagina, ext);
    await erroRepetidoSoma(painel, ext);
    await relatoLevaOLog(painel, ext, worker);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await worker.fechar();
    await paginaDeTeste.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
