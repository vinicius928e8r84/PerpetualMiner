'use strict';

const assert = require('assert');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const raiz = path.join(__dirname, '..', '..', '..');
const { chromium } = require(path.join(raiz, 'e2e', 'node_modules', '@playwright', 'test'));

const CODIGO = path.resolve(process.env.PM_RAIZ_DA_PROVA || raiz);
const CSP = "default-src 'none'; style-src 'unsafe-inline'";
const FUNDO = { light: 'rgb(247, 244, 238)', dark: 'rgb(18, 17, 16)' };
const CASOS = [
  { nome: 'recusa', erro: 'access_denied', troca: 'aceita', espera: { conectada: false, falha: 'chatgpt_access_denied' } },
  { nome: 'troca-falhou', erro: null, troca: 'fora_do_ar', espera: { conectada: false, falha: 'chatgpt_login_failed' } },
  { nome: 'sucesso', erro: null, troca: 'aceita', espera: { conectada: true, falha: null } },
];

const passo = texto => console.log(`ok: ${texto}`);

async function subirAConexao() {
  const filho = spawn(process.env.PYTHON || 'python3', ['-I', path.join(__dirname, '1177-conexao.py'), CODIGO], { stdio: ['pipe', 'pipe', 'inherit'] });
  const fila = [];
  const esperando = [];
  readline.createInterface({ input: filho.stdout }).on('line', linha => {
    const dados = JSON.parse(linha);
    if (esperando.length) esperando.shift()(dados);
    else fila.push(dados);
  });
  filho.on('exit', codigo => {
    if (esperando.length) { console.error(`a Conexão saiu (código ${codigo})`); process.exit(1); }
  });
  const proxima = () => new Promise(resolve => (fila.length ? resolve(fila.shift()) : esperando.push(resolve)));
  const { porta, codigo } = await proxima();
  return {
    porta,
    codigo,
    enviar: comando => { filho.stdin.write(`${JSON.stringify(comando)}\n`); return proxima(); },
    fechar: () => new Promise(resolve => { filho.once('exit', resolve); filho.stdin.end(); }),
  };
}

async function abrirAPagina(browser, conexao, caso, esquema) {
  const context = await browser.newContext({ colorScheme: esquema, viewport: { width: 1000, height: 720 } });
  await context.route('https://auth.openai.com/**', async route => {
    const consulta = await conexao.enviar({ autorizar: { url: route.request().url(), erro: caso.erro } });
    const retorno = new URL(new URL(route.request().url()).searchParams.get('redirect_uri'));
    for (const [chave, valor] of Object.entries(consulta)) retorno.searchParams.set(chave, valor);
    await route.fulfill({ status: 302, headers: { Location: retorno.toString() } });
  });
  const page = await context.newPage();
  const avisos = [];
  page.on('console', mensagem => avisos.push(`${mensagem.type()}: ${mensagem.text()}`));
  page.on('pageerror', erro => avisos.push(`pageerror: ${erro.message}`));
  await conexao.enviar({ troca: caso.troca });
  const { url } = await conexao.enviar({ iniciar: true });
  const [resposta] = await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === '/auth/callback'), page.goto(url)]);
  return { context, page, resposta, avisos };
}

async function conferirAPagina({ page, resposta, avisos }, conexao, esquema) {
  const endereco = new URL(page.url());
  assert.strictEqual(`${endereco.host}${endereco.pathname}`, `127.0.0.1:${conexao.porta}/auth/callback`);
  assert.strictEqual(resposta.status(), 200);
  assert.strictEqual(resposta.headers()['content-security-policy'], CSP);
  assert.strictEqual(await page.title(), 'PerpetualMiner');

  const marca = page.getByRole('img', { name: 'PerpetualMiner', exact: true });
  await marca.waitFor({ state: 'visible' });
  const caixa = await marca.boundingBox();
  assert.deepStrictEqual([caixa.width, caixa.height], [56, 56], 'a marca tem 56 px, então o estilo foi aplicado');
  assert.strictEqual((await page.locator('.nome').innerText()).trim(), 'PerpetualMiner');
  await page.getByRole('heading', { name: 'Pronto por aqui', exact: true }).waitFor({ state: 'visible' });
  await page.getByText('Pode fechar esta aba e voltar ao PerpetualMiner.', { exact: true }).waitFor({ state: 'visible' });
  await page.getByText('É lá que aparece se a entrada com o ChatGPT deu certo.', { exact: true }).waitFor({ state: 'visible' });

  const estilo = await page.evaluate(() => ({
    fundo: getComputedStyle(document.body).backgroundColor,
    raio: getComputedStyle(document.querySelector('main')).borderRadius,
    selo: Boolean(document.querySelector('.selo')),
  }));
  assert.strictEqual(estilo.fundo, FUNDO[esquema]);
  assert.strictEqual(estilo.raio, '20px');
  assert.deepStrictEqual(avisos, [], 'o console não tem erro nem violação da CSP');

  const html = await page.content();
  for (const chave of ['code', 'state', 'client_id']) {
    const valor = endereco.searchParams.get(chave);
    if (valor) assert(!html.includes(valor), `a página não repete o ${chave} do endereço`);
  }
  return estilo;
}

async function main() {
  const pasta = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'pm-prova1177-')));
  fs.mkdirSync(pasta, { recursive: true });
  const conexao = await subirAConexao();
  const browser = await chromium.launch({ channel: 'chromium', headless: !process.env.HEADED });
  console.log(`código provado: ${conexao.codigo}; Conexão real na porta ${conexao.porta}; evidências em ${pasta}`);
  try {
    for (const esquema of ['light', 'dark']) {
      for (const caso of CASOS) {
        await conexao.enviar({ apagar: true });
        const aberta = await abrirAPagina(browser, conexao, caso, esquema);
        const estilo = await conferirAPagina(aberta, conexao, esquema);
        await aberta.page.screenshot({ path: path.join(pasta, `${caso.nome}-${esquema === 'light' ? 'claro' : 'escuro'}.png`) });
        await aberta.context.close();
        const estado = await conexao.enviar({ estado: true });
        assert.deepStrictEqual({ conectada: estado.conectada, falha: estado.falha }, caso.espera, `o login de verdade ficou como o caso pede (${caso.nome})`);
        passo(`${caso.nome}, ${esquema}: a OpenAI redireciona para 127.0.0.1:${conexao.porta}/auth/callback, a Conexão responde 200 com a CSP "${CSP}"; `
          + `a marca (56 px) e "PerpetualMiner", "Pronto por aqui" e a próxima ação "Pode fechar esta aba e voltar ao PerpetualMiner." visíveis; `
          + `fundo ${estilo.fundo}, cartão com raio ${estilo.raio}, console limpo; selo ✓ ${estilo.selo ? 'presente' : 'ausente'}; `
          + `o login ficou ${JSON.stringify(caso.espera)}`);
      }
    }
  } finally {
    await browser.close();
    await conexao.fechar();
  }
}

main().catch(erro => {
  console.error(erro);
  process.exit(1);
});
