'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline');
const { parseArgs } = require('util');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));
const { paginaDeEnsaio } = require('./931-kinopoisk-ensaio');
const { escreverSemMostrar, apagarAoInterromper } = require('./931-sigilo');

const AJUDA = `uso: node scripts/prova/roteiros/931-kinopoisk.js <pasta das evidências> [--proxy <socks5://host:porta>] [--titulo <endereço de um título>] [--ensaio]

Passo 1 da #883 (legendas) no Kinopoisk, com a conta do dono (o que cada passo confere: scripts/prova/roteiros/931.md).
O e-mail da conta vem de PROVA_YANDEX_EMAIL ou é pedido na hora; o código que o Yandex manda ao e-mail é pedido na hora.
Sem terminal, os dois são lidos de arquivos que o script cria na pasta temporária dele (fora do repositório).
--ensaio troca o Kinopoisk por uma página local com o mesmo seletor de legenda e pula o login.
O perfil do Chromium é temporário e é apagado no fim, com a sessão da conta.`;

const KINOPOISK = 'https://hd.kinopoisk.ru/';
const SELETOR_DA_LEGENDA = '[data-tid="Subtitles"]';
const SELETOR_DOS_DADOS_DA_CONTA = 'header, [class*="avatar" i], [data-tid*="Avatar"], [data-tid*="Profile"], [class*="profile" i]';
const PRAZO_DA_RESPOSTA = 15 * 60 * 1000;
const passo = texto => console.log(`ok: ${texto}`);
const info = texto => console.log(`info: ${texto}`);
const esperar = ms => new Promise(fim => setTimeout(fim, ms));
const emUmaLinha = texto => texto.replace(/\s*\n\s*/g, ' ').trim();

const OPCOES = { proxy: { type: 'string' }, titulo: { type: 'string' }, ensaio: { type: 'boolean', default: false } };

function lerArgumentos(argv) {
  try {
    const { values, positionals } = parseArgs({ args: argv, options: OPCOES, allowPositionals: true });
    return { ...values, evidencias: positionals[0] || null };
  } catch (erro) {
    throw new Error(`${erro.message}\n\n${AJUDA}`);
  }
}

function abrirOChromium(pasta, proxy) {
  return chromium.launchPersistentContext(path.join(pasta, 'perfil'), {
    channel: 'chromium',
    headless: false,
    viewport: { width: 1280, height: 800 },
    locale: 'ru-RU',
    proxy: proxy ? { server: proxy } : undefined,
    handleSIGINT: false,
    handleSIGTERM: false,
    args: [`--disable-extensions-except=${raiz}`, `--load-extension=${raiz}`, '--window-size=1280,800', '--window-position=0,0'],
  });
}

async function foto(page, nome) {
  await page.screenshot({ path: path.join(process.env.EVIDENCIAS, nome), mask: [page.locator(SELETOR_DOS_DADOS_DA_CONTA)] });
}

function perguntarNoTerminal(pergunta) {
  const terminal = readline.createInterface({ input: process.stdin, output: process.stdout });
  terminal.on('SIGINT', () => process.emit('SIGINT'));
  return new Promise(fim => terminal.question(`${pergunta}: `, resposta => {
    terminal.close();
    fim(resposta.trim());
  }));
}

async function lerDoArquivo(pergunta, arquivo) {
  fs.writeFileSync(arquivo, '');
  console.log(`espera: ${pergunta}, numa linha, em ${arquivo}`);
  const ate = Date.now() + PRAZO_DA_RESPOSTA;
  while (Date.now() < ate) {
    const resposta = fs.readFileSync(arquivo, 'utf8').trim();
    if (resposta) {
      fs.rmSync(arquivo, { force: true });
      return resposta;
    }
    await esperar(2000);
  }
  throw new Error(`${pergunta}: nada chegou em 15 minutos`);
}

const perguntar = (pergunta, arquivo) => (process.stdin.isTTY ? perguntarNoTerminal(pergunta) : lerDoArquivo(pergunta, arquivo));

async function aceitarOsCookies(page) {
  const aceitar = page.getByRole('button', { name: /Allow essential cookies|Allow all|Разрешить все|Принять/ }).first();
  if (await aceitar.isVisible({ timeout: 3000 }).catch(() => false)) await aceitar.click();
}

async function disponibilidadeDoCatalogo(page) {
  const vistos = new Set();
  const ouvir = async resposta => {
    if (!/graphql/.test(resposta.url())) return;
    const corpo = await resposta.text().catch(() => '');
    for (const [, estado] of corpo.matchAll(/"availabilityStatus":"([A-Z_]+)"/g)) vistos.add(estado);
  };
  page.on('response', ouvir);
  await page.goto(KINOPOISK, { waitUntil: 'networkidle', timeout: 120000 }).catch(() => {});
  page.off('response', ouvir);
  return [...vistos];
}

async function entrarNoYandex(page, pasta) {
  await page.goto(`https://passport.yandex.ru/auth?retpath=${encodeURIComponent(KINOPOISK)}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await aceitarOsCookies(page);
  const email = process.env.PROVA_YANDEX_EMAIL || await perguntar('o e-mail da conta Yandex', path.join(pasta, 'email'));
  await page.getByRole('radio', { name: /^(Email|Почта)$/ }).check({ force: true }).catch(() => {});
  await escreverSemMostrar(page.getByRole('textbox').first(), email, 'o e-mail');
  await page.getByRole('button', { name: /^(Next|Войти|Далее)$/ }).click();
  const campo = page.locator('input[autocomplete="one-time-code"], input[inputmode="numeric"]').first();
  await campo.waitFor({ timeout: 60000 });
  await escreverSemMostrar(campo, await perguntar('o código que o Yandex mandou ao e-mail', path.join(pasta, 'codigo')), 'o código');
  await page.waitForURL(url => url.hostname.endsWith('kinopoisk.ru'), { timeout: 120000 });
  passo('a conta Yandex entrou por e-mail, sem o botão do Google, e voltou ao Kinopoisk');
}

async function tituloGratis(page) {
  await page.goto(KINOPOISK, { waitUntil: 'domcontentloaded', timeout: 120000 });
  const gratis = page.locator('a[href*="/film/"]', { hasText: /бесплатно/i }).first();
  await gratis.waitFor({ timeout: 30000 }).catch(() => {});
  if (await gratis.count()) return gratis.evaluate(a => a.href);
  throw new Error('não achei um título grátis na vitrine; passe --titulo');
}

async function ligarALegenda(page) {
  if (await page.locator(SELETOR_DA_LEGENDA).count()) return;
  await page.locator('video').first().hover();
  const botao = page.locator('[data-tid*="ubtitle"], [data-tid*="udio"], button[aria-label*="убтитр"]').first();
  if (!await botao.isVisible({ timeout: 30000 }).catch(() => false)) {
    console.log('espera: não achei o botão de legendas; ligue a legenda em inglês na janela do Chromium');
    return;
  }
  await botao.click();
  const inglesa = page.getByText(/^(English|Английские)/).first();
  await inglesa.waitFor({ timeout: 30000 }).catch(() => {});
  const faixa = await inglesa.count() ? inglesa : page.getByText(/^(Русские|Russian)/).first();
  if (!await faixa.count()) {
    console.log('espera: não achei a faixa de legenda no menu; escolha a legenda em inglês na janela do Chromium');
    return;
  }
  info(`legenda escolhida: ${await faixa.textContent()}`);
  await faixa.click();
}

async function tocarComLegenda(page, endereco) {
  await page.goto(endereco, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.getByRole('button', { name: /Смотреть|Watch/ }).first().click();
  await page.locator('video').first().waitFor({ timeout: 120000 });
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 3, null, { timeout: 120000 });
  await ligarALegenda(page);
  await page.locator(SELETOR_DA_LEGENDA).filter({ hasText: /\S/ }).first().waitFor({ timeout: 5 * 60 * 1000 });
  passo('o título toca no player do Kinopoisk e a legenda aparece em [data-tid="Subtitles"]');
}

async function legendaParada(page) {
  await page.evaluate(() => document.querySelector('video').pause());
  await esperar(500);
  return emUmaLinha(await page.locator(SELETOR_DA_LEGENDA).first().innerText());
}

async function retomarAteOutraLegenda(page, anterior) {
  await page.evaluate(() => document.querySelector('video').play());
  await page.waitForFunction(([seletor, texto]) => {
    const atual = document.querySelector(seletor)?.innerText.replace(/\s*\n\s*/g, ' ').trim();
    return atual && atual !== texto;
  }, [SELETOR_DA_LEGENDA, anterior], { timeout: 120000 });
}

async function minerarEConferir(page, frasesGuardadas, como, minerar) {
  const legenda = await legendaParada(page);
  const antes = (await frasesGuardadas()).length;
  await minerar();
  for (let i = 0; i < 50 && (await frasesGuardadas()).length === antes; i += 1) await esperar(200);
  const frases = await frasesGuardadas();
  assert.strictEqual(frases.length, antes + 1, `${como}: uma Frase nova (a legenda na tela era "${legenda}")`);
  const frase = frases.find(({ texto }) => texto === legenda);
  assert.ok(frase, `${como}: a Frase é a fala da tela "${legenda}" (guardadas: ${JSON.stringify(frases.map(({ texto }) => texto))})`);
  assert.strictEqual(frase.contexto?.fonte, 'kinopoisk', `${como}: o Contexto é do Kinopoisk`);
  assert.ok(frase.contexto?.titulo, `${como}: o Contexto tem o título`);
  await foto(page, `${como}.png`);
  passo(`${como}: a Frase é a fala da tela ("${legenda}"), Contexto kinopoisk, título "${frase.contexto.titulo}", detalhe "${frase.contexto.detalhe || ''}"`);
  return legenda;
}

async function noPainel(context, extensao) {
  const page = await context.newPage();
  await page.goto(`${extensao}/painel/painel.html#frases`);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(process.env.EVIDENCIAS, '4-painel-frases.png') });
  await page.close();
  passo('o Painel mostra as duas Frases (4-painel-frases.png)');
}

async function catalogoAberto(page) {
  const estados = await disponibilidadeDoCatalogo(page);
  await aceitarOsCookies(page);
  await foto(page, '1-vitrine.png');
  info(`availabilityStatus da vitrine: ${estados.join(', ') || 'nenhum'}`);
  assert.ok(!estados.includes('RESTRICTED') || estados.includes('AVAILABLE'), 'o catálogo está bloqueado por região (RESTRICTED): rode com --proxy');
}

async function minerarAsDuasFalas(page, frasesGuardadas) {
  const primeira = await minerarEConferir(page, frasesGuardadas, '3a-alt-s', () => page.keyboard.press('Alt+KeyS'));
  await retomarAteOutraLegenda(page, primeira);
  await minerarEConferir(page, frasesGuardadas, '3b-botao', async () => {
    await page.locator('video').first().hover();
    await page.locator('perpetualminer-overlay button.pm-botao').first().click();
  });
}

async function extensaoNoAr(context, ensaio) {
  if (ensaio) await context.route(`${KINOPOISK}**`, rota => rota.fulfill({ contentType: 'text/html; charset=utf-8', body: paginaDeEnsaio(rota.request().url()) }));
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  return {
    endereco: `chrome-extension://${new URL(sw.url()).host}`,
    frasesGuardadas: async () => (await sw.evaluate(() => chrome.storage.local.get('frases').then(dados => dados.frases))) ?? [],
  };
}

async function provarNoKinopoisk(context, opcoes, pasta) {
  const extensao = await extensaoNoAr(context, opcoes.ensaio);
  const page = await context.newPage();
  await catalogoAberto(page);
  if (!opcoes.ensaio) await entrarNoYandex(page, pasta);
  await tocarComLegenda(page, opcoes.titulo || await tituloGratis(page));
  await foto(page, '2-legenda-na-tela.png');
  await minerarAsDuasFalas(page, extensao.frasesGuardadas);
  await noPainel(context, extensao.endereco);
}

function apagarOsRestos(pasta, comEvidenciasFora) {
  const restos = comEvidenciasFora ? [''] : ['perfil', 'email', 'codigo'];
  for (const resto of restos) fs.rmSync(path.join(pasta, resto), { recursive: true, force: true, maxRetries: 5 });
}

async function conduzir() {
  const opcoes = lerArgumentos(process.argv.slice(2));
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-931-'));
  process.env.EVIDENCIAS = opcoes.evidencias || path.join(pasta, 'evidencias');
  fs.mkdirSync(process.env.EVIDENCIAS, { recursive: true });
  const context = await abrirOChromium(pasta, opcoes.proxy);
  apagarAoInterromper({ fechar: () => context.close(), apagar: () => apagarOsRestos(pasta, Boolean(opcoes.evidencias)) });
  try {
    await provarNoKinopoisk(context, opcoes, pasta);
    console.log(`evidências em ${process.env.EVIDENCIAS}`);
  } finally {
    await context.close();
    apagarOsRestos(pasta, Boolean(opcoes.evidencias));
  }
}

conduzir().catch(erro => {
  console.error(erro);
  process.exit(1);
});
