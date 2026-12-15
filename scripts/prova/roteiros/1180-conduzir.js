'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { parearNoServiceWorker, pedirDaPagina } = require(path.join(raiz, 'e2e', 'pareamento-de-teste'));
const { subirPortaDaConexaoDeTeste, regrasQueTiramAPortaDoComputador } = require(path.join(raiz, 'e2e', 'fakes', 'porta-da-conexao'));
const { criarFakeAnki } = require(path.join(raiz, 'e2e', 'fakes', 'anki'));
const { INGLESAS } = require(path.join(raiz, 'e2e', 'apoio-do-envio'));

const JANELAS = [{ width: 1878, height: 967 }, { width: 1366, height: 768 }];
const OS_DOIS = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: 20 } };
const ESTILOS = 'ankiBridgePresets';
const PRAZO_DA_PREVIA = 60_000;
const LOCAIS = /^(127\.0\.0\.1|localhost)$/;

const passo = texto => console.log(`ok: ${texto}`);

async function ate(oQue, condicao, prazo) {
  const fim = Date.now() + prazo;
  while (!condicao()) {
    if (Date.now() > fim) throw new Error(`esperei ${prazo} ms por ${oQue}`);
    await new Promise(resolve => setTimeout(resolve, 200));
  }
}
const nomeDa = janela => `${janela.width}x${janela.height}`;

function lerAPorta() {
  const porta = Number(process.env.PM_ANKI_PORTA);
  assert.ok(porta > 0 && porta !== 8766, 'rode pelo anki-de-teste.py, que dá PM_ANKI_PORTA (nunca 8766)');
  return porta;
}

function marcarQuandoOEnvioAparece() {
  new MutationObserver(() => {
    const lugar = document.querySelector('.bv-envio');
    if (!lugar?.dataset.estado || window.__primeiroQuadroDoEnvio) return;
    window.__primeiroQuadroDoEnvio = { estado: lugar.dataset.estado, ms: Math.round(performance.now()), texto: lugar.innerText };
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-estado'] });
}

async function abrirOChromium(pasta, janela, { porta, nome, anki }) {
  const context = await chromium.launchPersistentContext(path.join(pasta, `perfil-${nome}-${nomeDa(janela)}`), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    viewport: janela,
    args: [
      `--disable-extensions-except=${raiz}`,
      `--load-extension=${raiz}`,
      `--host-resolver-rules=${regrasQueTiramAPortaDoComputador(porta)}`,
      '--no-proxy-server',
    ],
  });
  await context.route(url => /^https?:$/.test(url.protocol) && !LOCAIS.test(url.hostname), route => route.abort('blockedbyclient'));
  if (anki) await context.route(anki.padrao, anki.tratar);
  await context.addInitScript(marcarQuandoOEnvioAparece);
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  await parearNoServiceWorker(sw);
  await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_auto_miner_settings: OS_DOIS, frases: [INGLESAS[0]] });
  const page = context.pages()[0] || await context.newPage();
  return { context, tela: { page, pasta, nome: nomeDa(janela), base: `chrome-extension://${new URL(sw.url()).host}/painel/painel.html` } };
}

function oQueRola(page) {
  return page.evaluate(() => [document.scrollingElement, ...document.querySelectorAll('body *')]
    .filter(el => el.scrollHeight > el.clientHeight + 1 && (el === document.scrollingElement || /auto|scroll/.test(getComputedStyle(el).overflowY)))
    .filter(el => el.getClientRects().length > 0)
    .map(el => ({ quem: el === document.scrollingElement ? 'página' : `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${[...el.classList].join('.')}`, altura: el.scrollHeight, janela: el.clientHeight })));
}

const falhas = [];

async function semRolagem(page, onde, pasta) {
  const rolam = await oQueRola(page);
  if (rolam.length === 0) return true;
  const foto = path.join(pasta, `rola-${falhas.length + 1}.png`);
  await page.screenshot({ path: foto, fullPage: true });
  falhas.push(`${onde}: rola ${JSON.stringify(rolam)} (${path.basename(foto)})`);
  console.log(`FALHA: ${falhas.at(-1)}`);
  return false;
}

const previaDoPasso = page => page.locator('.bv-card .bv-niveis > .previa');

async function oCartaoDoAnkiNaPrevia(previa) {
  await previa.locator('iframe.previa__quadro').waitFor({ timeout: PRAZO_DA_PREVIA });
  const quadro = previa.locator('iframe.previa__quadro');
  await quadro.contentFrame().locator('body').filter({ hasText: /\S/ }).waitFor({ timeout: PRAZO_DA_PREVIA });
  return quadro.evaluate(el => ({
    altura: el.getBoundingClientRect().height,
    largura: el.getBoundingClientRect().width,
    zoom: el.contentDocument.documentElement.style.zoom || '1',
    rolaPorDentro: el.contentDocument.documentElement.scrollHeight > el.contentDocument.documentElement.clientHeight + 1,
    overflow: el.contentDocument.documentElement.style.overflow,
    fundoDoCartao: Math.ceil(el.contentDocument.body.getBoundingClientRect().bottom),
    alturaVisivel: el.contentWindow.innerHeight,
    texto: el.contentDocument.body.innerText.trim(),
  }));
}

const radioDo = (page, idioma, nivel) => page.locator('.bv-card').getByRole('group', { name: idioma, exact: true }).getByRole('radio', { name: nivel });

const cartoesDoAnkiDeTeste = [];

function guardarOCartaoDoAnkiDeTeste(page) {
  page.context().on('response', async resposta => {
    if (!resposta.url().endsWith('/anki/card-preview') || resposta.status() !== 200) return;
    const pedido = JSON.parse(resposta.request().postData() || '{}');
    if (pedido.lang !== 'en' || pedido.nivel !== 'iniciante') return;
    cartoesDoAnkiDeTeste.push(await resposta.json().catch(() => null));
  });
}

async function oPasso7(tela) {
  const { page, base, nome, pasta } = tela;
  guardarOCartaoDoAnkiDeTeste(page);
  await page.goto(`${base}#boas-vindas/nivel`);
  const previa = previaDoPasso(page);
  await previa.waitFor();
  assert.strictEqual(await page.locator('.bv-card .previa').count(), 1, 'uma prévia só para os dois idiomas');
  assert.match(await previa.locator('.previa__titulo').innerText(), /^Prévia do cartão · Inglês$/);
  const ingles = await oCartaoDoAnkiNaPrevia(previa);
  assert.ok(ingles.altura <= 270, `a prévia compacta tem no máximo 270 px (tem ${ingles.altura})`);
  const lado = await page.evaluate(() => {
    const blocos = document.querySelector('.bv-niveis__blocos').getBoundingClientRect();
    const previa = document.querySelector('.bv-niveis > .previa').getBoundingClientRect();
    return { blocos: blocos.right, previa: previa.left, topo: Math.abs(previa.top - blocos.top) };
  });
  assert.ok(lado.previa >= lado.blocos && lado.topo < 2, `a prévia fica à direita dos controles, no mesmo topo (${JSON.stringify(lado)})`);
  assert.strictEqual(await previa.locator('.previa__legenda').evaluate(el => el.classList.contains('veio-so-leitor')), true, 'a legenda fica só para o leitor de tela');
  const naoRola = await semRolagem(page, `passo 7 em ${nome}`, pasta);
  await page.screenshot({ path: path.join(pasta, `passo7-ingles-${nome}.png`) });
  passo(`${nome}: passo 7 com os dois idiomas ligados tem uma prévia só, à direita, com o Cartão que o Anki de teste desenhou (${ingles.largura}x${ingles.altura} px, zoom ${ingles.zoom}, cartão até ${ingles.fundoDoCartao} de ${ingles.alturaVisivel} px visíveis, overflow ${ingles.overflow}), e ${naoRola ? 'a página não rola' : 'A PÁGINA ROLA'}`);

  await oNivelDoRusso(tela, previa);
  await oQuizTiraAPrevia(tela, previa);
}

const lerOsEstilos = page => page.evaluate(chave => new Promise(resolve => chrome.storage.local.get(chave, dados => resolve(dados[chave]))), ESTILOS);

async function oNivelDoRusso({ page, nome, pasta }, previa) {
  const antes = await lerOsEstilos(page);
  await radioDo(page, 'Russo', 'Iniciante').focus();
  await previa.locator('.previa__titulo', { hasText: 'Prévia do cartão · Russo' }).waitFor();
  const russoIniciante = await oCartaoDoAnkiNaPrevia(previa);
  assert.match(russoIniciante.texto, /[А-Яа-яЁё]/, 'a prévia passa a mostrar o Cartão russo');
  passo(`${nome}: o foco no nível do Russo troca a prévia para "Prévia do cartão · Russo", com o Cartão russo do Anki`);

  await page.locator('.bv-card').getByRole('group', { name: 'Russo', exact: true }).locator('label', { hasText: 'Intermediário' }).click();
  await previa.locator('.previa__legenda', { hasText: 'Intermediário' }).waitFor();
  await page.waitForFunction(chave => new Promise(resolve => chrome.storage.local.get(chave, dados => resolve(dados[chave]?.ru?.nivel === 'intermediario'))), ESTILOS);
  const guardado = await lerOsEstilos(page);
  assert.strictEqual(guardado.en?.nivel ?? 'iniciante', 'iniciante', 'o Inglês continua no Iniciante');
  assert.ok(!guardado.en?.versao, `o Inglês não ganha versão nova (antes ${JSON.stringify(antes)})`);
  const russoIntermediario = await oCartaoDoAnkiNaPrevia(previa);
  assert.notStrictEqual(russoIntermediario.texto, russoIniciante.texto, 'o Cartão do Intermediário é outro');
  const naoRolaNoIntermediario = await semRolagem(page, `passo 7 com o Russo no Intermediário em ${nome}`, pasta);
  await page.screenshot({ path: path.join(pasta, `passo7-russo-intermediario-${nome}.png`) });
  passo(`${nome}: escolher Intermediário no Russo grava só ru.nivel = intermediario (${JSON.stringify(guardado)}) e a prévia mostra o Cartão do Intermediário; ${naoRolaNoIntermediario ? 'a página continua sem rolar' : 'A PÁGINA ROLA'}`);
}

async function oQuizTiraAPrevia({ page, nome }, previa) {
  await page.locator('.bv-card').getByRole('group', { name: 'Inglês', exact: true }).getByRole('button', { name: 'Não sei meu nível, quero descobrir' }).click();
  await page.locator('.bv-niveis--com-quiz').waitFor();
  assert.strictEqual(await previa.isVisible(), false, 'com o quiz aberto, a prévia única sai da tela');
  passo(`${nome}: com o quiz aberto a prévia única sai, e o quiz ocupa a largura`);
}

async function oPasso9({ page, base, nome, pasta }) {
  await page.goto(`${base}#boas-vindas/envio`);
  const lugar = page.locator('.bv-envio');
  await lugar.locator('.bv-envio__enviando').waitFor();
  const naoRolaDepoisDoQuiz = await semRolagem(page, `passo 9 enviando, vindo do passo 7 com o quiz aberto (sem recarregar), em ${nome}`, pasta);
  passo(`${nome}: do passo 7 com o quiz aberto para o passo 9, sem recarregar: ${naoRolaDepoisDoQuiz ? 'a página não rola' : 'A PÁGINA ROLA'}`);

  await page.reload();
  await lugar.locator('.bv-envio__enviando').waitFor();
  const primeiro = await page.evaluate(() => window.__primeiroQuadroDoEnvio);
  assert.strictEqual(primeiro?.estado, 'enviando', `o primeiro estado do passo é "enviando" (${JSON.stringify(primeiro)})`);
  assert.match(primeiro.texto, /^Enviando…\s+Montando o cartão com áudio e imagem\. Pode levar alguns segundos\.$/);
  assert.strictEqual(await lugar.locator('.bv-envio__esqueleto').count(), 1, 'o esqueleto do cartão está lá');
  const naoRola = await semRolagem(page, `passo 9 enviando, aberto direto, em ${nome}`, pasta);
  await page.screenshot({ path: path.join(pasta, `passo9-enviando-${nome}.png`) });
  passo(`${nome}: passo 9 aberto direto já nasce em "Enviando…" (o primeiro estado que o passo pinta), com o ponto, a ajuda e o esqueleto, ${primeiro.ms} ms depois do início da página; ${naoRola ? 'a página não rola' : 'A PÁGINA ROLA'}`);
  await page.waitForFunction(() => document.querySelector('.bv-envio')?.dataset.estado !== 'enviando', null, { timeout: 240_000 });
  passo(`${nome}: no Anki de teste (sem chave da OpenAI) o Envio termina em "${await lugar.getAttribute('data-estado')}": ${(await lugar.innerText()).replace(/\s+/g, ' ').trim()}`);
}

async function oPasso9Enviado({ page, base, nome, pasta }, anki) {
  const cartaoReal = cartoesDoAnkiDeTeste.find(Boolean);
  if (cartaoReal) anki.responder('POST', '/anki/card-preview', () => ({ status: 200, json: cartaoReal }));
  await page.goto(`${base}#boas-vindas/envio`);
  const lugar = page.locator('.bv-envio');
  await ate('o Envio do passo 9 ser criado', () => anki.envios.length === 1, 60_000);
  const [envio] = anki.envios;
  await lugar.locator('.bv-envio__enviando').waitFor();
  const naoRolaEnviando = await semRolagem(page, `passo 9 enviando (Conexão de mentira) em ${nome}`, pasta);
  passo(`${nome}: com a Conexão de mentira, o passo 9 em "Enviando…": ${naoRolaEnviando ? 'a página não rola' : 'A PÁGINA ROLA'}`);
  anki.moverEnvio(envio.jobId, { stage: 'send_to_anki', cartoes: { [`${envio.entries[0].phraseId}-0`]: 'added' } });
  anki.concluirEnvio(envio.jobId);
  await page.waitForFunction(() => ['enviado', 'falhou'].includes(document.querySelector('.bv-envio')?.dataset.estado), null, { timeout: 120_000 });
  const estado = await lugar.getAttribute('data-estado');
  if (estado === 'falhou') {
    await page.screenshot({ path: path.join(pasta, `passo9-falhou-${nome}.png`) });
    throw new Error(`o Envio falhou: ${await lugar.innerText()}`);
  }
  const previa = lugar.locator('.previa');
  const cartao = await oCartaoDoAnkiNaPrevia(previa);
  assert.ok(cartao.altura <= 270, `a prévia do cartão enviado tem no máximo 270 px (tem ${cartao.altura})`);
  const lado = await page.evaluate(() => {
    const texto = document.querySelector('.bv-envio__texto').getBoundingClientRect();
    const previa = document.querySelector('.bv-envio > .previa').getBoundingClientRect();
    return { texto: texto.right, previa: previa.left };
  });
  assert.ok(lado.previa >= lado.texto, `texto e prévia lado a lado (${JSON.stringify(lado)})`);
  const naoRola = await semRolagem(page, `passo 9 enviado em ${nome}`, pasta);
  await page.screenshot({ path: path.join(pasta, `passo9-enviado-${nome}.png`) });
  passo(`${nome}: com a Conexão de mentira do e2e (o Anki de teste não tem OpenAI) o Envio chega, e a prévia é ${cartaoReal ? 'o Cartão que o Anki de teste desenhou no passo 7' : 'o Cartão do contrato (sem o do Anki de teste)'}; "Cartão enviado ao Anki" com o texto à esquerda e o Cartão à direita (${cartao.largura}x${cartao.altura} px, zoom ${cartao.zoom}, cartão até ${cartao.fundoDoCartao} de ${cartao.alturaVisivel} px visíveis, overflow ${cartao.overflow}); ${naoRola ? 'a página não rola' : 'A PÁGINA ROLA'}`);
}

function lerAChave(arquivo) {
  const linha = fs.readFileSync(arquivo, 'utf8').split('\n').find(texto => /^\s*(export\s+)?OPENAI_API_KEY\s*=/.test(texto));
  const chave = linha?.replace(/^[^=]*=\s*/, '').trim().replace(/^(['"])(.*)\1$/, '$2');
  assert.ok(chave?.startsWith('sk-'), `${arquivo} não tem uma OPENAI_API_KEY que comece com sk-`);
  return chave;
}

async function notasNoBaralho(page) {
  const corpo = { decks: [{ deckName: 'PerpetualMiner::Inglês', lang: 'en' }] };
  const { status, json } = await pedirDaPagina(page, { metodo: 'POST', caminho: '/anki/stats/decks', corpo });
  assert.strictEqual(status, 200, `/anki/stats/decks respondeu ${status}`);
  return json.decks[0]?.notes ?? 0;
}

async function colarAChave({ page, base }, chave) {
  await page.goto(`${base}#boas-vindas/ia`);
  try {
    await page.locator('#bv-ia-campo').fill(chave);
  } catch {
    throw new Error('não deu para colar a chave no campo do passo 5 (#bv-ia-campo)');
  }
  await page.locator('#bv-ia-conferir').click();
  await page.getByText('Chave conferida').waitFor({ timeout: 60_000 });
  passo('1366x768: no passo 5, a chave da OpenAI colada foi conferida pela Conexão do Anki de teste ("Chave conferida")');
}

async function apagarAChave(page) {
  const estado = () => pedirDaPagina(page, { metodo: 'POST', caminho: '/ia/estado', corpo: {} });
  const { versao = 0, conta = '' } = (await estado()).json?.openai || {};
  const { status } = await pedirDaPagina(page, { metodo: 'POST', caminho: '/ia/openai/chave/apagar', corpo: { versao, conta } });
  const depois = (await estado()).json?.openai;
  assert.strictEqual(depois?.configurada, false, `a chave saiu do Anki de teste (apagar respondeu ${status})`);
  passo('a chave da OpenAI foi apagada da Conexão do Anki de teste (/ia/estado: configurada = false)');
}

async function oEnvioDeVerdadeChega({ page, nome, pasta }) {
  const lugar = page.locator('.bv-envio');
  await page.waitForFunction(() => ['enviado', 'falhou'].includes(document.querySelector('.bv-envio')?.dataset.estado), null, { timeout: 600_000 });
  const estado = await lugar.getAttribute('data-estado');
  const texto = (await lugar.innerText()).replace(/\s+/g, ' ').trim();
  await page.screenshot({ path: path.join(pasta, `passo9-envio-de-verdade-${nome}.png`) });
  assert.strictEqual(estado, 'enviado', `o Envio de verdade terminou em "${estado}": ${texto}`);
  assert.ok(texto.includes('Cartão enviado ao Anki'), `a tela diz "Cartão enviado ao Anki" (${texto})`);
  return lugar;
}

async function oPasso9DeVerdade(tela) {
  const { page, base, nome, pasta } = tela;
  await page.goto(`${base}#boas-vindas/ia`);
  const antes = await notasNoBaralho(page);
  await colarAChave(tela, lerAChave(process.env.PROVA_CHAVE_DA_OPENAI));
  await page.goto(`${base}#boas-vindas/envio`);
  const lugar = await oEnvioDeVerdadeChega(tela);
  const cartao = await oCartaoDoAnkiNaPrevia(lugar.locator('.previa'));
  assert.ok(cartao.altura <= 270, `a prévia do cartão enviado tem no máximo 270 px (tem ${cartao.altura})`);
  const naoRola = await semRolagem(page, `passo 9 enviado de verdade em ${nome}`, pasta);
  const depois = await notasNoBaralho(page);
  assert.strictEqual(depois, antes + 1, `o Baralho PerpetualMiner::Inglês ganhou uma nota (antes ${antes}, depois ${depois})`);
  passo(`${nome}: Envio de verdade (OpenAI e Anki de teste): "Cartão enviado ao Anki", com a prévia da nota gravada, desenhada pelo Anki (${cartao.largura}x${cartao.altura} px, zoom ${cartao.zoom}, cartão até ${cartao.fundoDoCartao} de ${cartao.alturaVisivel} px visíveis); o Baralho PerpetualMiner::Inglês foi de ${antes} para ${depois} notas; ${naoRola ? 'a página não rola' : 'A PÁGINA ROLA'}`);
}

async function provarOEnvioDeVerdade(pasta) {
  const janela = JANELAS[1];
  const { context, tela } = await abrirOChromium(pasta, janela, { porta: lerAPorta(), nome: 'openai' });
  try {
    await oPasso9DeVerdade(tela);
  } finally {
    await apagarAChave(tela.page).catch(erro => console.error(`FALHA: não deu para apagar a chave do Anki de teste: ${erro.message}`));
    await context.close();
    fs.rmSync(path.join(pasta, `perfil-openai-${nomeDa(janela)}`), { recursive: true, force: true });
  }
}

async function main() {
  const pasta = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'prova-1180-')));
  fs.mkdirSync(pasta, { recursive: true });
  if (process.env.PROVA_CHAVE_DA_OPENAI) {
    await provarOEnvioDeVerdade(pasta);
    console.log(`evidências em ${pasta}`);
    if (falhas.length) throw new Error(`${falhas.length} tela(s) rolam:\n${falhas.join('\n')}`);
    return;
  }
  for (const janela of process.env.PROVA_SO_ENVIADO ? [] : JANELAS) {
    const { context, tela } = await abrirOChromium(pasta, janela, { porta: lerAPorta(), nome: 'anki' });
    try {
      await oPasso7(tela);
      await oPasso9(tela);
    } finally {
      await context.close();
    }
  }
  for (const janela of JANELAS) {
    const anki = criarFakeAnki();
    const portaDeTeste = await subirPortaDaConexaoDeTeste();
    portaDeTeste.atender(anki.responderNaPortaDeTeste);
    const { context, tela } = await abrirOChromium(pasta, janela, { porta: portaDeTeste.porta, nome: 'fake', anki });
    try {
      await oPasso9Enviado(tela, anki);
    } finally {
      await context.close();
      await portaDeTeste.fechar();
    }
  }
  console.log(`evidências em ${pasta}`);
  if (falhas.length) throw new Error(`${falhas.length} tela(s) rolam:\n${falhas.join('\n')}`);
}

main().catch(erro => {
  console.error(erro);
  process.exit(1);
});
