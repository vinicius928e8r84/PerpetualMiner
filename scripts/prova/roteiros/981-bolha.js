'use strict';


const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));

const PRAZO_DA_RESPOSTA = 15_000;
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function ate(condicao, motivo, { vezes = 80, intervalo = 250 } = {}) {
  for (let i = 0; i < vezes; i++) {
    const valor = await condicao();
    if (valor) return valor;
    await esperar(intervalo);
  }
  throw new Error(`não aconteceu: ${motivo}`);
}

async function abrirOChromium({ pasta, portaDoWorker, dominio, portaDeDepuracao = 9339 }) {
  const processo = spawn(chromium.executablePath(), [
    `--user-data-dir=${path.join(pasta, 'perfil')}`,
    `--remote-debugging-port=${portaDeDepuracao}`,
    `--disable-extensions-except=${raiz}`,
    `--load-extension=${raiz}`,
    `--host-resolver-rules=MAP ${dominio} 127.0.0.1:${portaDoWorker}`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
    '--no-first-run',
    '--no-sandbox',
    '--window-size=1280,800',
    'about:blank',
  ], { stdio: 'ignore' });
  const endereco = `http://127.0.0.1:${portaDeDepuracao}`;
  const browser = await ate(() => chromium.connectOverCDP(endereco).catch(() => null), 'o Chromium abrir a porta de depuração');
  const nome = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8')).name;
  const sw = await ate(async () => {
    for (const worker of browser.contexts()[0].serviceWorkers()) {
      if (await worker.evaluate(() => chrome.runtime.getManifest().name).catch(() => null) === nome) return worker;
    }
    return null;
  }, 'o service worker da extensão subir');
  return {
    sw,
    endereco,
    fechar: async () => { await browser.close().catch(() => {}); processo.kill(); },
  };
}

function conversar(webSocketDebuggerUrl) {
  const ws = new WebSocket(webSocketDebuggerUrl);
  const respostas = new Map();
  let ultimo = 0;
  ws.addEventListener('message', ({ data }) => {
    const mensagem = JSON.parse(data);
    respostas.get(mensagem.id)?.(mensagem);
    respostas.delete(mensagem.id);
  });
  const mandar = (method, params = {}) => ws.send(JSON.stringify({ id: ++ultimo, method, params }));
  const pedir = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ultimo + 1;
    const semResposta = setTimeout(() => {
      respostas.delete(id);
      reject(new Error(`${method}: a bolha não respondeu em ${PRAZO_DA_RESPOSTA} ms`));
    }, PRAZO_DA_RESPOSTA);
    respostas.set(id, mensagem => {
      clearTimeout(semResposta);
      return mensagem.error ? reject(new Error(`${method}: ${mensagem.error.message}`)) : resolve(mensagem.result);
    });
    mandar(method, params);
  });
  return new Promise(resolve => ws.addEventListener('open', () => resolve({ pedir, mandar, fechar: () => ws.close() })));
}

async function abrirABolhaComoOCliqueNoIcone({ sw, endereco }) {
  await sw.evaluate(async () => {
    const [janela] = await chrome.windows.getAll({ windowTypes: ['normal'] });
    await chrome.windows.update(janela.id, { focused: true });
    await chrome.action.openPopup({ windowId: janela.id });
  });
  const alvo = await ate(async () => (await (await fetch(`${endereco}/json/list`)).json())
    .find(({ url }) => url.endsWith('popup/popup.html')), 'a bolha do popup abrir');
  const { pedir, mandar, fechar } = await conversar(alvo.webSocketDebuggerUrl);
  const avaliar = async expressao => {
    const { result, exceptionDetails } = await pedir('Runtime.evaluate', { expression: expressao, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(`${expressao}: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
    return result.value;
  };
  const centro = seletor => avaliar(`(() => { const no = document.querySelector(${JSON.stringify(seletor)}); if (!no) return null; const r = no.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  const bolha = {
    avaliar,
    ate: (expressao, motivo) => ate(() => avaliar(expressao), motivo),
    async clicar(seletor) {
      const [x, y] = await ate(() => centro(seletor), `${seletor} aparecer`);
      for (const type of ['mousePressed', 'mouseReleased']) {
        await pedir('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
      }
    },
    escrever: texto => pedir('Input.insertText', { text: texto }),
    async foto(arquivo) {
      const { data } = await pedir('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(arquivo, Buffer.from(data, 'base64'));
    },
    async fechar() {
      mandar('Runtime.evaluate', { expression: 'window.close()' });
      fechar();
      await ate(async () => !(await (await fetch(`${endereco}/json/list`)).json()).some(({ url }) => url.endsWith('popup/popup.html')), 'a bolha fechar');
    },
  };
  await bolha.ate('!!document.querySelector("#relato-abrir")', 'o Reportar aparecer na bolha');
  return bolha;
}

module.exports = { abrirOChromium, abrirABolhaComoOCliqueNoIcone, ate };
