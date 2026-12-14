'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const conexaoReal = require(path.join(raiz, 'e2e', 'conexao-real'));
const { parearNoServiceWorker } = require(path.join(raiz, 'e2e', 'pareamento-de-teste'));
const { criarRotasDoEnvio } = require(path.join(raiz, 'e2e', 'fakes', 'rotas-do-envio'));
const { subir, DOMINIO } = require('./989-worker-simulado');

const HOJE = '10/12/2026';
const frase = (id, texto, extras = {}) => ({ id, texto, data: HOJE, streaming: 'netflix', idioma: 'Inglês', ...extras });
const SACK = frase(1765400000005, 'She hit the sack early.', { keywords: ['sack@3'] });
const ARM = frase(1765400000004, 'It costs an arm and a leg.');
const LATE = frase(1765400000003, 'Better late than never.');
const RUSSA = frase(1765400000002, 'Я улыбаюсь каждое утро.', { idioma: 'Russo' });
const BARALHO = 'PerpetualMiner::Baralho Secreto da Ana';
const CONEXAO = /^http:\/\/(127\.0\.0\.1|localhost):8766\//;
const GEMINI = /^https:\/\/generativelanguage\.googleapis\.com\//;
const CAPTURA_EM_JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
const ENVIO_DE_PONTA = { en: { enabled: true, dailyLimit: 20 }, ru: { enabled: false, dailyLimit: 20 } };

const passo = texto => console.log(`ok: ${texto}`);
const evidencia = nome => path.join(process.env.EVIDENCIAS, nome);
const guardar = (nome, dados) => fs.writeFileSync(evidencia(nome), `${JSON.stringify(dados, null, 2)}\n`);
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

async function ate(oQue, condicao, prazo = 30_000) {
  for (const inicio = Date.now(); Date.now() - inicio < prazo; await esperar(200)) {
    const valor = await condicao();
    if (valor) return valor;
  }
  throw new Error(`não aconteceu em ${prazo} ms: ${oQue}`);
}

const abrirOChromium = ({ pasta, worker }) => chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
  channel: 'chromium',
  headless: !process.env.HEADED,
  viewport: { width: 1280, height: 800 },
  args: [
    `--disable-extensions-except=${raiz}`,
    `--load-extension=${raiz}`,
    `--host-resolver-rules=MAP ${DOMINIO} 127.0.0.1:${worker.porta}`,
    '--ignore-certificate-errors',
    '--no-proxy-server',
  ],
});

function levarAConexaoReal(context, conexao) {
  const estado = { ligada: true };
  const tratar = async route => {
    const url = new URL(route.request().url());
    url.port = String(conexao.porta);
    if (!estado.ligada) return route.abort('connectionrefused').catch(() => {});
    try {
      return await route.fulfill({ response: await route.fetch({ url: url.toString() }) });
    } catch {
      return route.abort('connectionrefused').catch(() => {});
    }
  };
  return context.route(CONEXAO, tratar).then(() => estado);
}

async function oWorkerAceita(corpo) {
  const { validar } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'validar.mjs')));
  const { ESQUEMA_DO_RELATO } = await import(pathToFileURL(path.join(raiz, 'relato', 'worker', 'src', 'esquema.mjs')));
  const { captura } = corpo.privado;
  assert.match(captura ?? '', CAPTURA_EM_JPEG, 'o relato leva privado.captura, um JPEG em data URL');
  const comACapturaSeparada = { ...corpo, privado: { ...corpo.privado, captura: { mime: 'image/jpeg', base64: captura.slice(captura.indexOf(',') + 1) } } };
  assert.deepStrictEqual(validar(corpo, ESQUEMA_DO_RELATO), comACapturaSeparada, 'o Worker aceita o relato sem tirar nenhum campo (a captura volta como { mime, base64 })');
}

const caixinhaDe = page => page.getByRole('dialog', { name: 'Reportar um problema' });
const reportar = dentro => dentro.getByRole('button', { name: 'Reportar', exact: true });
const nomesDosBotoes = local => local.getByRole('button').evaluateAll(botoes => botoes.map(b => b.textContent.trim()));

async function oReportarEnvia(page, worker, local, nome) {
  const antes = worker.relatos().length;
  await reportar(local).click();
  const caixinha = caixinhaDe(page);
  await caixinha.waitFor();
  assert.ok(await caixinha.getByRole('textbox', { name: 'O que aconteceu?' }).evaluate(el => el === document.activeElement), 'abre a caixinha com o campo focado');
  await page.screenshot({ path: evidencia(`${nome}-caixinha.png`) });
  await caixinha.getByRole('button', { name: 'Enviar', exact: true }).click();
  await page.locator('.veio-toast', { hasText: 'Relato enviado' }).last().waitFor();
  const novos = await ate('o Worker recebe o relato', () => worker.relatos().length > antes && worker.relatos().slice(antes));
  assert.strictEqual(novos.length, 1, 'um clique, um relato');
  guardar(`${nome}.json`, novos[0].corpo);
  await oWorkerAceita(novos[0].corpo);
  return novos[0].corpo;
}

function moverOsEnviosNaConexao(conexao) {
  const estado = { paraAReal: [], agora: () => new Date() };
  const { api } = criarRotasDoEnvio({ estado, modelo: null });
  const aplicar = async () => {
    for (const comando of estado.paraAReal.splice(0)) {
      const { erro } = await conexao.enviar(comando);
      if (erro) throw new Error(`a fila da Conexão recusou: ${erro}`);
    }
  };
  return {
    async criados(n) {
      const { envios } = await ate(`${n} Envio(s) na fila da Conexão`, async () => {
        const lidos = await conexao.enviar({ envios: true });
        return lidos.envios.length >= n && lidos;
      });
      api.espelharEnvios(envios);
      return envios.slice(-n);
    },
    async concluir(jobId, conclusao) { api.concluirEnvio(jobId, conclusao); await aplicar(); },
    async mover(jobId, movimento) { api.moverEnvio(jobId, movimento); await aplicar(); },
  };
}

async function abrirOPainel(page, id, hash) {
  await page.goto(`chrome-extension://${id}/painel/painel.html${hash}`);
  await page.getByRole('heading', { level: 1 }).waitFor();
}

async function marcarEEnviar(page, textos) {
  const caixas = page.locator('#frases-lista .veio-frase').getByRole('checkbox', { name: 'Selecionar frase' });
  for (const caixa of await caixas.all()) await caixa.uncheck();
  for (const texto of textos) await page.locator('#frases-lista .veio-frase').filter({ hasText: texto }).getByRole('checkbox', { name: 'Selecionar frase' }).check();
  await page.locator('#frases-barra').getByRole('button', { name: 'Enviar ao Anki', exact: true }).click();
}

async function vocabularioQueFalha({ page, id, worker, conexao }) {
  await conexao.enviar({ colecao: { quebra: true, baralhos: [] } });
  await abrirOPainel(page, id, '#anki/vocabulario');
  const aviso = page.locator('#anki-vocabulario').getByRole('alert');
  await aviso.waitFor();
  assert.deepStrictEqual(await nomesDosBotoes(aviso), ['Tentar de novo', 'Reportar'], 'Reportar fica depois da ação do aviso');
  await page.screenshot({ path: evidencia('vocabulario-falhou.png') });
  const corpo = await oReportarEnvia(page, worker, aviso, 'vocabulario-falhou');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.por, corpo.publico.codigo], ['painel/anki/vocabulario', 'aviso-de-erro', 'BRG-20']);
  await conexao.enviar({ colecao: { baralhos: [] } });
  passo(`a coleção ilegível na Conexão: o aviso vermelho do Vocabulário ("${(await aviso.innerText()).split('\n')[0]}") tem Tentar de novo e Reportar; o relato diz painel/anki/vocabulario, aviso-de-erro e BRG-20`);
}

async function envioEmParte({ page, id, worker, envios }) {
  await abrirOPainel(page, id, '#frases');
  await marcarEEnviar(page, [SACK.texto, ARM.texto]);
  const [job] = await envios.criados(1);
  await envios.concluir(job.jobId, { falhas: [ARM.id], erroDoCartao: 'anki_write_failed' });
  const resumo = page.getByRole('dialog', { name: /^Envio concluído/ });
  const doIngles = resumo.getByRole('group', { name: 'Inglês' });
  await doIngles.getByText('1 não entrou').waitFor({ timeout: 30_000 });
  assert.deepStrictEqual(await nomesDosBotoes(doIngles.locator('.relato-par')), ['Tentar de novo', 'Reportar']);
  await page.screenshot({ path: evidencia('envio-em-parte.png') });

  await reportar(doIngles).click();
  await caixinhaDe(page).waitFor();
  await page.keyboard.press('Escape');
  await ate('o Esc fecha a caixinha', async () => (await caixinhaDe(page).count()) === 0);
  assert.ok(await resumo.isVisible(), 'o Esc da caixinha não fecha o resumo');
  assert.ok(await reportar(doIngles).evaluate(el => el === document.activeElement), 'o foco volta ao Reportar');
  passo('Concluído em parte: o Baralho que falhou tem Tentar de novo e Reportar; o Esc da caixinha fecha só ela, o resumo fica e o foco volta ao Reportar');

  const corpo = await oReportarEnvia(page, worker, doIngles, 'envio-em-parte');
  assert.deepStrictEqual([corpo.publico.por, corpo.publico.codigo], ['aviso-de-erro', 'ENV-10']);
  assert.deepStrictEqual(corpo.publico.envio, { etapa: 'partial', terminouComo: 'em_parte', cartoes: 2, falhas: 1, codigos: ['anki_write_failed'] });
  assert.ok(!JSON.stringify(corpo).includes('Secreto'), 'sem o nome do Baralho');
  assert.ok(await resumo.isVisible(), 'o resumo continua aberto depois do relato');
  passo('o relato do Baralho que falhou diz aviso-de-erro, ENV-10 e o Envio (partial, em_parte, 2 cartões, 1 falha, anki_write_failed), sem o nome do Baralho');
  await resumo.getByRole('button', { name: 'Manter' }).click();
}

async function envioQueNaoFoi({ page, id, worker, envios }) {
  await abrirOPainel(page, id, '#frases');
  await marcarEEnviar(page, [LATE.texto, RUSSA.texto]);
  const [doIngles, doRusso] = (await envios.criados(3)).slice(-2).sort((a, b) => a.lang.localeCompare(b.lang));
  await envios.mover(doRusso.jobId, { stage: 'generate_cards' });
  await envios.concluir(doIngles.jobId, { erro: 'anki_write_failed' });
  const progresso = page.getByRole('dialog', { name: 'Enviando ao Anki…' });
  const cartao = progresso.getByRole('group', { name: /^Envio em inglês/ });
  await cartao.getByText('Não concluído').waitFor({ timeout: 30_000 });
  assert.strictEqual(await reportar(progresso.getByRole('group', { name: /^Envio em russo/ })).count(), 0, 'o Envio que anda não tem Reportar');
  await page.screenshot({ path: evidencia('envio-nao-concluido.png') });

  const corpo = await oReportarEnvia(page, worker, cartao, 'envio-nao-concluido');
  assert.deepStrictEqual([corpo.publico.por, corpo.publico.codigo], ['aviso-de-erro', 'ENV-07']);
  assert.deepStrictEqual({ ...corpo.publico.envio, cartoes: typeof corpo.publico.envio.cartoes }, { etapa: 'failed', terminouComo: null, cartoes: 'number', falhas: 1, codigos: ['anki_write_failed'] });
  assert.ok(await progresso.isVisible(), 'o progresso continua aberto');
  passo('Não concluído com o russo ainda andando: a linha de baixo do cartão inglês tem Reportar (o russo não); o relato diz ENV-07 e o Envio (failed, sem terminouComo, 1 falha, anki_write_failed)');
  await envios.concluir(doRusso.jobId, {});
  const resumo = page.getByRole('dialog', { name: /^Envio concluído/ });
  await resumo.waitFor({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await ate('o resumo fecha', async () => (await resumo.count()) === 0);
}

async function boasVindasPasso1({ page, id, sw, worker }) {
  await page.goto(`chrome-extension://${id}/painel/painel.html#boas-vindas/minerar`);
  await page.locator('.bv-card h2').waitFor();
  await sw.evaluate(() => {
    globalThis.gravarDeVerdade = chrome.storage.local.set;
    chrome.storage.local.set = () => { throw new Error('QUOTA_BYTES quota exceeded'); };
  });
  await page.getByRole('textbox', { name: 'Cole ou escreva uma frase' }).fill('Break a leg');
  await page.getByRole('button', { name: 'Minerar', exact: true }).click();
  const falha = page.locator('.bv-card .bv-falha:not([hidden])');
  await reportar(falha).waitFor();
  await sw.evaluate(() => { chrome.storage.local.set = globalThis.gravarDeVerdade; });
  assert.strictEqual(await falha.innerText(), 'Não deu para minerar a frase. Tente de novo. Reportar');
  await page.screenshot({ path: evidencia('boas-vindas-passo-1-falhou.png') });
  const corpo = await oReportarEnvia(page, worker, falha, 'boas-vindas-passo-1-falhou');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.por, corpo.publico.codigo], ['boas-vindas/passo-1', 'aviso-de-erro', 'POP-06']);
  assert.deepStrictEqual(corpo.publico.boasVindas, { ...corpo.publico.boasVindas, estadoDoPasso: 'falhou', codigo: 'POP-06' });
  assert.ok(!JSON.stringify(corpo).includes('Break a leg'), 'sem a frase digitada');
  passo('Boas-vindas, passo 1, com o disco recusando: a linha POP-06 termina com o link Reportar; o relato diz boas-vindas/passo-1, aviso-de-erro, POP-06 e falhou');
}

function geminiDeMentira(context) {
  const fila = [
    route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: 'The ferry left without a single passenger.' }] } }] }) }),
    route => route.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 429, message: 'Resource has been exhausted (e.g. check quota).', status: 'RESOURCE_EXHAUSTED' } }) }),
  ];
  return context.route(GEMINI, route => (fila.shift() || fila[0])(route));
}

async function fotoQueFalhou({ context, page, id, sw, worker }) {
  await geminiDeMentira(context);
  await sw.evaluate(dados => chrome.storage.local.set(dados), { geminiApiKey: 'chave-da-prova' });
  await page.goto(`chrome-extension://${id}/bookreader/bookreader.html`);
  const fotos = [
    { name: 'IMG_0001-da-Ana.png', mimeType: 'image/png', buffer: fs.readFileSync(path.join(raiz, 'e2e', 'pages', 'pagina-marcada.png')) },
    { name: 'pagina secreta.webp', mimeType: 'image/webp', buffer: fs.readFileSync(path.join(raiz, 'docs', 'assets', 'captura-foto.webp')) },
  ];
  await page.locator('#foto-arquivo').setInputFiles(fotos);
  const aviso = page.getByRole('alert').filter({ hasText: 'Não deu para ler a foto 2.' });
  await aviso.waitFor({ timeout: 30_000 });
  assert.deepStrictEqual(await aviso.getByRole('button').evaluateAll(b => b.map(el => el.getAttribute('aria-label') || el.textContent.trim())), ['Reportar', 'Fechar']);
  await page.screenshot({ path: evidencia('foto-falhou.png') });
  const corpo = await oReportarEnvia(page, worker, aviso, 'foto-falhou');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.por, corpo.publico.codigo], ['minerar-foto', 'aviso-de-erro', 'FOT-11']);
  assert.deepStrictEqual(corpo.publico.fotos.itens.map(f => [f.estado, f.codigo, f.tamanho]), [['lida', null, fotos[0].buffer.length], ['falhou', 'FOT-11', fotos[1].buffer.length]]);
  for (const pessoal of ['IMG_0001', 'pagina secreta', 'chave-da-prova', 'ferry']) assert.ok(!JSON.stringify(corpo).includes(pessoal), `no relato: ${pessoal}`);
  passo('Minerar de uma foto, a 2ª com o Gemini em 429: o aviso "Não deu para ler a foto 2." tem Reportar antes do X; o relato diz minerar-foto, aviso-de-erro, FOT-11 e as duas fotos, sem nome de arquivo, frase nem chave');
}

async function boasVindasPasso9({ page, id, sw, worker, aConexao }) {
  await sw.evaluate(dados => chrome.storage.local.set(dados), { pm_auto_miner_settings: ENVIO_DE_PONTA });
  aConexao.ligada = false;
  await page.goto(`chrome-extension://${id}/painel/painel.html#boas-vindas/envio`);
  const falha = page.locator('.bv-envio').getByRole('alert').filter({ hasText: 'Este cartão não foi' });
  await falha.waitFor({ timeout: 60_000 });
  assert.deepStrictEqual(await nomesDosBotoes(falha), ['Tentar de novo', 'Abrir o Anki', 'Reportar']);
  await page.screenshot({ path: evidencia('boas-vindas-passo-9-falhou.png') });
  const corpo = await oReportarEnvia(page, worker, falha, 'boas-vindas-passo-9-falhou');
  assert.deepStrictEqual([corpo.publico.tela, corpo.publico.por, corpo.publico.codigo, corpo.publico.boasVindas.estadoDoPasso], ['boas-vindas/passo-9', 'aviso-de-erro', 'ONB-23', 'falhou']);
  passo('Boas-vindas, passo 9, com a Conexão desligada: "Este cartão não foi" tem Tentar de novo, Abrir o Anki e Reportar; o relato diz boas-vindas/passo-9, aviso-de-erro, ONB-23 e falhou');
}

async function conduzir() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-979-'));
  process.env.EVIDENCIAS = process.argv[2] || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const worker = await subir({ arquivoDosRelatos: path.join(pasta, 'relatos.jsonl') });
  const conexao = await conexaoReal.subir();
  const context = await abrirOChromium({ pasta, worker });
  try {
    const aConexao = await levarAConexaoReal(context, conexao);
    const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const id = new URL(sw.url()).host;
    await parearNoServiceWorker(sw);
    await sw.evaluate(dados => chrome.storage.local.set(dados), {
      pm_relato_consentido: true, pm_anki_ja_conectou: true, frases: [SACK, ARM, LATE, RUSSA], ankiBridgePresets: { en: { deckName: BARALHO } },
    });
    const prova = { context, page: await context.newPage(), id, sw, worker, conexao, aConexao, envios: moverOsEnviosNaConexao(conexao) };
    for (const etapa of [vocabularioQueFalha, envioEmParte, envioQueNaoFoi, boasVindasPasso1, fotoQueFalhou, boasVindasPasso9]) await etapa(prova);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    await worker.fechar();
    await conexao.fechar();
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
