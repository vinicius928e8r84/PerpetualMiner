'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { CERTA } = require(path.join(raiz, 'e2e', 'apoio-do-quiz.js'));

const CERTAS = new Set(Object.values(CERTA));
const SO_O_INGLES = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };
const PERFIL = ['Só dubladas ou com legenda em português', 'Preciso traduzir quase tudo'];
const BRILHO = [1046.5, 1318.51, 1567.98, 2093];

const passo = texto => console.log(`ok: ${texto}`);

function escutarOSom() {
  const Real = window.AudioContext;
  window.__som = { contextos: [], notas: [] };
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      window.__som.contextos.push(this);
    }

    createOscillator() {
      const oscilador = super.createOscillator();
      const tocar = oscilador.start.bind(oscilador);
      oscilador.start = (...quando) => {
        window.__som.notas.push({ hz: Math.round(oscilador.frequency.value * 100) / 100, tipo: oscilador.type });
        return tocar(...quando);
      };
      return oscilador;
    }
  };
}

async function abrirOChromium(pasta) {
  const context = await chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    viewport: { width: 1280, height: 860 },
    recordVideo: { dir: path.join(pasta, 'videos'), size: { width: 1280, height: 860 } },
    args: [`--disable-extensions-except=${raiz}`, `--load-extension=${raiz}`],
  });
  await context.addInitScript(escutarOSom);
  await context.addInitScript(guardarORetrato);
  return context;
}

async function abrirOPasso(context) {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await sw.evaluate(automatica => chrome.storage.local.set({ pm_auto_miner_settings: automatica }), SO_O_INGLES);
  const page = context.pages()[0] || await context.newPage();
  await page.goto(`chrome-extension://${new URL(sw.url()).host}/painel/painel.html#boas-vindas/nivel`);
  const grupo = page.locator('.bv-card').getByRole('group', { name: 'Inglês', exact: true });
  const quiz = grupo.locator('.quiz');
  return {
    page,
    grupo,
    quiz,
    opcoes: quiz.locator('.quiz__opcao'),
    progresso: quiz.locator('.quiz__progresso'),
    som: () => page.evaluate(() => ({ estados: window.__som.contextos.map(c => c.state), notas: window.__som.notas })),
    foto: nome => page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }),
  };
}

async function entrarNoQuiz({ grupo, quiz }) {
  await grupo.getByRole('button', { name: 'Não sei meu nível, quero descobrir' }).click();
  for (const resposta of PERFIL) await quiz.getByRole('button', { name: resposta, exact: true }).click();
}

function guardarORetrato() {
  const retrato = (no) => {
    const errada = no.querySelector('.quiz__opcao[data-estado="errada"]');
    return {
      fala: no.querySelector('.quiz__feedback')?.textContent.trim() ?? '',
      trilha: [...no.querySelectorAll('.quiz__cristal')].map(cristal => cristal.dataset.marca).join(' '),
      calor: no.querySelector('.quiz__sequencia').dataset.calor,
      marcada: no.querySelector('.quiz__opcao[data-estado="certa"]')?.textContent.trim() ?? '',
      movimentoDaErrada: errada ? getComputedStyle(errada).animationName : null,
      movimentoDaPergunta: getComputedStyle(no.querySelector('.quiz__opcao')).animationName,
    };
  };
  window.__retrato = retrato;
  window.__esperarAResposta = (no) => {
    window.__visto = null;
    const observador = new MutationObserver(() => {
      if (!no.querySelector('.quiz__opcao[data-estado="certa"]')) return;
      observador.disconnect();
      window.__visto = retrato(no);
    });
    observador.observe(no, { subtree: true, attributes: true, attributeFilter: ['data-estado'] });
  };
}

async function responder({ quiz, opcoes, progresso }, jeito, numero) {
  await progresso.filter({ hasText: `Pergunta ${numero} de` }).waitFor();
  const certa = (await opcoes.allTextContents()).map(texto => texto.trim()).find(texto => CERTAS.has(texto));
  assert.ok(certa, `a pergunta ${numero} tem uma alternativa certa conhecida`);
  const alvo = jeito === 'certo' ? opcoes.getByText(certa, { exact: true }) : opcoes.filter({ hasNotText: certa }).first();
  await quiz.evaluate(no => window.__esperarAResposta(no));
  await alvo.click();
  const visto = await (await quiz.page().waitForFunction(() => window.__visto)).jsonValue();
  assert.ok(visto.marcada.startsWith(certa), `a certa da pergunta ${numero} fica marcada`);
  return visto;
}

async function aPerguntaEntraEmCascata(tela) {
  await entrarNoQuiz(tela);
  await tela.progresso.filter({ hasText: 'Pergunta 1 de 3' }).waitFor();
  const visto = await tela.quiz.evaluate(no => window.__retrato(no));
  assert.strictEqual(visto.trilha, 'atual falta falta');
  assert.strictEqual(visto.calor, '0');
  assert.strictEqual(visto.movimentoDaPergunta, 'quiz-chegar');
  assert.deepStrictEqual(await tela.som(), { estados: [], notas: [] }, 'nenhum som antes da primeira resposta');
  await tela.foto('1-primeira-pergunta.png');
  passo('a primeira pergunta entra em cascata, com a trilha de três cristais e sem som antes da primeira resposta');
}

async function tresSeguidasEsquentam(tela) {
  await responder(tela, 'certo', 1);
  await responder(tela, 'certo', 2);
  const visto = await responder(tela, 'certo', 3);
  await tela.foto('2-tres-seguidas.png');
  assert.strictEqual(visto.calor, '3');
  assert.strictEqual(visto.fala, 'Certo. 3 seguidas.');
  assert.strictEqual(visto.trilha, 'acertou acertou acertou');
  const { estados, notas } = await tela.som();
  assert.deepStrictEqual(estados, ['running'], 'um AudioContext só, tocando');
  assert.strictEqual(notas.length, 7, 'duas notas no primeiro e no segundo acerto, três no terceiro');
  passo('três acertos seguidos: o selo no calor 3, "Certo. 3 seguidas.", sete notas num AudioContext que toca de verdade');
}

async function errarNaoTemSom(tela) {
  await responder(tela, 'certo', 4);
  const antes = (await tela.som()).notas.length;
  const visto = await responder(tela, 'errado', 5);
  await tela.foto('3-o-erro.png');
  assert.strictEqual(visto.movimentoDaErrada, 'quiz-tremor');
  assert.strictEqual(visto.calor, '0');
  assert.strictEqual(visto.fala, 'Não foi essa. A certa está marcada.');
  assert.strictEqual(visto.trilha, 'acertou acertou acertou acertou errou falta');
  assert.strictEqual((await tela.som()).notas.length, antes, 'errar não toca nada');
  passo('o erro: a alternativa balança, a sequência esfria, o cristal marca o erro e nenhum som toca');
}

const numeros = tela => tela.quiz.locator('.quiz__numero').allTextContents();
const conquistas = tela => tela.quiz.getByRole('list', { name: 'Conquistas' }).getByRole('listitem').allTextContents();
const contado = tela => tela.quiz.locator('.quiz__valor[data-conta]').evaluate(no => getComputedStyle(no).getPropertyValue('--quiz-n').trim());

async function esperarAContagem(tela, total) {
  await tela.page.waitForFunction(esperado => {
    const no = document.querySelector('.quiz__valor[data-conta]');
    return no && getComputedStyle(no).getPropertyValue('--quiz-n').trim() === esperado;
  }, total);
  assert.strictEqual(await contado(tela), total);
}

async function oResultadoComemora(tela) {
  await responder(tela, 'certo', 6);
  await tela.quiz.getByRole('heading', { level: 4, name: 'Nível sugerido em inglês' }).waitFor();
  await tela.quiz.locator('.quiz__confete--revelacao .quiz__pedaco').first().waitFor({ state: 'attached' });
  assert.strictEqual(await tela.quiz.locator('.quiz__porta[data-cheia]').count(), 3);
  assert.strictEqual((await tela.quiz.locator('.quiz__porta[data-alvo]').textContent()).trim(), 'Avançado');
  assert.deepStrictEqual(await numeros(tela), ['Certas5 de 6', 'Melhor sequência4', 'Escuta1 de 2', 'Pontos110']);
  assert.deepStrictEqual(await conquistas(tela), ['Sequência de 4']);
  await esperarAContagem(tela, '110');
  assert.strictEqual(await tela.quiz.locator('.quiz__confete--perfeita').count(), 0);
  await tela.foto('4-o-resultado.png');
  passo('o resultado: três portas até o Avançado, o confete, os quatro números, os pontos contando até 110 e a conquista "Sequência de 4"');
}

async function aRodadaPerfeita(tela) {
  await tela.quiz.getByRole('button', { name: 'Sair do quiz' }).click();
  await entrarNoQuiz(tela);
  for (const numero of [1, 2, 3, 4, 5, 6]) await responder(tela, 'certo', numero);
  await tela.quiz.getByRole('heading', { level: 4, name: 'Nível sugerido em inglês' }).waitFor();
  await tela.quiz.locator('.quiz__confete--perfeita .quiz__pedaco').first().waitFor({ state: 'attached' });
  assert.deepStrictEqual(await conquistas(tela), ['Rodada perfeita', 'Sequência de 6', 'Bom ouvido']);
  assert.deepStrictEqual(await numeros(tela), ['Certas6 de 6', 'Melhor sequência6', 'Escuta2 de 2', 'Pontos200']);
  await esperarAContagem(tela, '200');
  assert.deepStrictEqual((await tela.som()).notas.slice(-4).map(nota => nota.hz), BRILHO);
  await tela.foto('5-a-rodada-perfeita.png');
  passo('a rodada perfeita: as três conquistas, 200 pontos, o segundo confete e o brilho de quatro notas depois do acorde');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-1168-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const context = await abrirOChromium(pasta);
  let video = null;
  try {
    const tela = await abrirOPasso(context);
    video = await tela.page.video().path();
    await aPerguntaEntraEmCascata(tela);
    await tresSeguidasEsquentam(tela);
    await errarNaoTemSom(tela);
    await oResultadoComemora(tela);
    await aRodadaPerfeita(tela);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    if (video) fs.copyFileSync(video, path.join(process.env.EVIDENCIAS, 'quiz.webm'));
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
