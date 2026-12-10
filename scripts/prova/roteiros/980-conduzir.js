'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const A_FRASE = {
  id: 1765400000002, texto: 'You should take it for granted.', data: '10/12/2026', streaming: 'netflix', idioma: 'Inglês',
  keywords: ['take@4', 'it@6', 'for@8', 'granted@10', '|', 'should@2'], autoKeyword: false, status: 'exported',
  contexto: { fonte: 'netflix', titulo: 'A Série da Ana', detalhe: 'S01E02 · O episódio' },
};
const RUSSA = {
  id: 1765400000001, texto: 'Я тебя никогда не забуду.', data: '10/12/2026', streaming: 'youtube', idioma: 'Russo',
  keywords: ['забуду@8'], autoKeyword: true, contexto: { fonte: 'youtube', titulo: 'Canal Secreto', detalhe: 'parte 2' },
};
const OUTRA_DO_HISTORICO = {
  id: 1765400000000, texto: 'Eu nunca vou esquecer aquela noite em Lisboa', data: '10/12/2026', streaming: 'web', idioma: 'Inglês',
  contexto: { fonte: 'web', titulo: 'Diário da Ana', detalhe: 'página 7' },
};
const NOME_DO_INSETO = 'Reportar um problema nesta frase';
const ACOES = ['Editar texto', 'Editar contexto', 'Copiar frase', NOME_DO_INSETO, 'Apagar frase'];

const passo = texto => console.log(`ok: ${texto}`);
const guardar = (nome, dados) => fs.writeFileSync(path.join(process.env.EVIDENCIAS, nome), `${JSON.stringify(dados, null, 2)}\n`);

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
  await sw.evaluate(dados => chrome.storage.local.set(dados), { frases: [A_FRASE, RUSSA, OUTRA_DO_HISTORICO], pm_relato_consentido: true });
  const page = await context.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`chrome-extension://${new URL(sw.url()).host}/painel/painel.html#frases`);
  const cartao = texto => page.locator('#frases-lista .veio-frase').filter({ hasText: texto });
  const caixinha = page.getByRole('dialog', { name: 'Reportar um problema' });
  return {
    page,
    cartao,
    caixinha,
    inseto: texto => cartao(texto).getByRole('button', { name: NOME_DO_INSETO }),
    enviar: caixinha.getByRole('button', { name: 'Enviar', exact: true }),
    foto: (nome, alvo = page) => alvo.screenshot({ path: path.join(process.env.EVIDENCIAS, nome) }),
  };
}

const opacidadeDasAcoes = inseto => inseto.evaluate(el => getComputedStyle(el.closest('.veio-frase__acoes')).opacity);

async function esperarOpacidade(inseto, esperada, quando) {
  for (let tentativa = 0; tentativa < 40; tentativa++) {
    if (await opacidadeDasAcoes(inseto) === esperada) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  assert.fail(`${quando}: as ações deviam estar com opacidade ${esperada}, estão com ${await opacidadeDasAcoes(inseto)}`);
}

async function insetoComOMouseEOFoco({ page, cartao, inseto, foto }) {
  await cartao(A_FRASE.texto).waitFor();
  const nomes = await cartao(A_FRASE.texto).locator('.veio-frase__acoes button').evaluateAll(botoes => botoes.map(b => b.getAttribute('aria-label')));
  assert.deepStrictEqual(nomes, ACOES, 'o inseto está entre as ações, antes de Apagar');
  await page.mouse.move(5, 5);
  await esperarOpacidade(inseto(A_FRASE.texto), '0', 'sem mouse nem foco');
  await foto('1-cartao-em-repouso.png', cartao(A_FRASE.texto));
  await cartao(A_FRASE.texto).hover();
  await esperarOpacidade(inseto(A_FRASE.texto), '1', 'com o mouse no cartão');
  assert.strictEqual(await inseto(A_FRASE.texto).getAttribute('title'), NOME_DO_INSETO, 'o tooltip diz o nome');
  await foto('2-inseto-no-hover.png', cartao(A_FRASE.texto));
  passo('o inseto está entre as ações do cartão (antes de Apagar) e aparece com o mouse');

  await page.mouse.move(5, 5);
  await esperarOpacidade(inseto(A_FRASE.texto), '0', 'o mouse saiu');
  await cartao(A_FRASE.texto).getByRole('button', { name: 'Copiar frase' }).focus();
  await page.keyboard.press('Tab');
  assert.strictEqual(await inseto(A_FRASE.texto).evaluate(el => el === document.activeElement), true, 'o Tab chega ao inseto');
  await esperarOpacidade(inseto(A_FRASE.texto), '1', 'com o foco do teclado');
  await foto('3-inseto-com-o-foco.png', cartao(A_FRASE.texto));
  passo('com o foco do teclado (Tab) o inseto aparece, focado');
}

async function umCliqueAbreECorpoChega({ page, inseto, caixinha, enviar, foto }, worker, frase, nome) {
  const antes = worker.relatos().length;
  await page.keyboard.press('Escape');
  await page.locator('#frases-lista .veio-frase').filter({ hasText: frase.texto }).hover();
  await inseto(frase.texto).click();
  await caixinha.waitFor();
  await foto(`${nome}-caixinha.png`);
  await enviar.click();
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).last().waitFor();
  for (let tentativa = 0; tentativa < 100 && worker.relatos().length === antes; tentativa++) await new Promise(resolve => setTimeout(resolve, 50));
  const novos = worker.relatos().slice(antes);
  assert.strictEqual(novos.length, 1, 'um clique, um relato');
  guardar(`${nome}.json`, novos[0].corpo);
  return novos[0].corpo;
}

async function oWorkerAceita(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), corpo, 'o Worker aceita o relato sem tirar nenhum campo');
}

function soAFraseDoRelato(corpo, frase, outras) {
  const publico = JSON.stringify(corpo.publico);
  for (const proibido of [frase.texto, frase.contexto.titulo, frase.contexto.detalhe]) assert.ok(!publico.includes(proibido), `na parte pública: ${proibido}`);
  const tudo = JSON.stringify(corpo);
  for (const outra of outras) for (const dela of [outra.texto, outra.contexto.titulo]) assert.ok(!tudo.includes(dela), `outra Frase do Histórico no relato: ${dela}`);
}

async function relatoDaFrase(painel, worker) {
  const corpo = await umCliqueAbreECorpoChega(painel, worker, A_FRASE, 'relato-frase-da-lista');
  assert.strictEqual(corpo.publico.tela, 'painel/frases');
  assert.strictEqual(corpo.publico.por, 'frase-da-lista');
  assert.deepStrictEqual(corpo.publico.frase, { fonte: 'netflix', idioma: 'en', palavra: 'termo', estado: 'enviada', termos: 2 });
  assert.deepStrictEqual(corpo.privado.frase, { texto: A_FRASE.texto, palavras: ['take it for granted', 'should'], contexto: A_FRASE.contexto });
  soAFraseDoRelato(corpo, A_FRASE, [RUSSA, OUTRA_DO_HISTORICO]);
  await oWorkerAceita(corpo);
  passo('um clique no inseto abre a caixinha; o relato diz frase-da-lista, a parte pública só tem Fonte, Idioma, auto/termo, estado e Termos, a privada tem o texto, as Palavras e o Contexto, e nenhuma outra Frase vai');

  const russo = await umCliqueAbreECorpoChega(painel, worker, RUSSA, 'relato-frase-russa');
  assert.deepStrictEqual(russo.publico.frase, { fonte: 'youtube', idioma: 'ru', palavra: 'auto', estado: 'pendente', termos: 1 });
  assert.deepStrictEqual(russo.privado.frase, { texto: RUSSA.texto, palavras: ['забуду'], contexto: RUSSA.contexto });
  soAFraseDoRelato(russo, RUSSA, [A_FRASE, OUTRA_DO_HISTORICO]);
  await oWorkerAceita(russo);
  passo('a Frase russa com a Palavra automática: idioma ru, palavra auto, estado pendente, 1 Termo');
}

async function itemDaLateralSemFrase({ page, caixinha, enviar }, worker) {
  const antes = worker.relatos().length;
  await page.getByRole('button', { name: /Reportar bug/ }).click();
  await caixinha.waitFor();
  await enviar.click();
  for (let tentativa = 0; tentativa < 100 && worker.relatos().length === antes; tentativa++) await new Promise(resolve => setTimeout(resolve, 50));
  const [{ corpo }] = worker.relatos().slice(antes);
  guardar('relato-lugar-fixo.json', corpo);
  assert.strictEqual(corpo.publico.por, 'lugar-fixo');
  assert.ok(!('frase' in corpo.publico) && !('frase' in corpo.privado), 'o item da lateral não leva Frase');
  passo('o item "Reportar bug" da lateral continua lugar-fixo, sem Frase');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-980-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const context = await abrirOChromium({ pasta, worker });
  try {
    const painel = await prepararOPainel(context);
    await insetoComOMouseEOFoco(painel);
    await relatoDaFrase(painel, worker);
    await itemDaLateralSemFrase(painel, worker);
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
