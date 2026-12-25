'use strict';

const assert = require('assert');
const fs = require('fs');
const { REGRAS } = require('./verificar');
const { repositorioDeTestes } = require('./apoio-de-testes');
const { raizTemporaria } = require('./apoio-sem-comentario');

const regra = Object.fromEntries(REGRAS.map(r => [r.id, r]));
const linhas = (...textos) => `${textos.join('\n')}\n`;

let total = 0;
function confere(obtido, esperado, porque) {
  assert.deepStrictEqual(obtido, esperado, porque);
  total++;
}

function emRepositorio(arquivos, caso) {
  const raiz = repositorioDeTestes(arquivos);
  try {
    return caso(raiz);
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
  }
}

emRepositorio({ 'lib/a.js': 'function*gerar() {}\nfunction outra() {}\n' }, raiz => {
  const spec = fonte => regra['e2e-funcao-interna'].verificar('e2e/tests/a.spec.js', fonte, raiz);
  confere(spec('await page.evaluate(() => gerar());\n').length, 1, 'um gerador sem espaço depois do *, numa árvore sem todas as pastas');
  confere(spec('await page.evaluate(() => window.fora.outra());\n').length, 0, 'o método de outro objeto não é a função da extensão');
  confere(spec('outra();\nawait page.evaluate(() => 1);\n').length, 0, 'o que vem antes do evaluate não é dele');
  confere(spec(linhas('await page.evaluate(() => {', '  // Exceção de teste: catálogo (docs/testes.md).', '  return outra();', '});')).length, 0, 'a marca dentro do evaluate');
});

const exemplo = (caminho, daExtensao) => ({ daExtensao, pedido: { metodo: 'GET', caminho } });
const contrato = (...exemplos) => JSON.stringify({ exemplos });
const pedir = (raiz, rota) => regra['contrato-fechado'].verificar('lib/a.js', `fetch(\`\${ENDERECO}${rota}\`);\n`, raiz)[0].detalhe;

emRepositorio({ 'complemento/contrato/exemplos.json': contrato(exemplo('/pagina', false), exemplo('/health', true)) }, raiz => {
  confere(pedir(raiz, '/pagina').includes('não tem exemplo'), true, 'o exemplo que não é da extensão não vale');
  confere(pedir(raiz, '/health').includes('o contrato tem'), true, 'a rota da extensão');
});
emRepositorio({
  'complemento/contrato/exemplos.json': contrato(),
  'complemento/contrato/carregar.js': `module.exports = { carregar: () => (${contrato(exemplo('/juntada', true))}) };\n`,
}, raiz => confere(pedir(raiz, '/juntada').includes('o contrato tem'), true, 'o carregador do contrato manda'));

confere(regra['indice-de-arquivos'].seAplica('docs/arquivos/a.md.orig'), false, 'só o .md é do índice');
confere(regra['indice-de-arquivos'].seAplica('lib/contest_a.js'), true, '`test_` no meio do nome não é um teste');

const SPEC_VISUAL = 'e2e/tests/a-visual.spec.js';
const png = nome => [`${SPEC_VISUAL}-snapshots/${nome}-linux.png`, 'x'];
const livro = entradas => ({ 'e2e/aprovados-visuais/a-visual.json': JSON.stringify(entradas) });
const aprovacoes = (arquivos, fonte) => emRepositorio({ [SPEC_VISUAL]: fonte, ...arquivos }, raiz => regra['aprovacao-visual'].verificar(SPEC_VISUAL, fonte, raiz));
const comFoto = nome => linhas("test('a', async ({ page }) => {", `  await expect(page).toHaveScreenshot('${nome}.png');`, '});');

confere(aprovacoes(Object.fromEntries([png('foto')]), linhas("test('a', async ({ page }) => {", "  test.fixme(true, 'espera');", "  await expect(page).toHaveScreenshot('foto.png');", '});')), [],
  'o fixme no corpo do teste, como nas specs do repositório');
const comLivro = entrada => aprovacoes({ ...Object.fromEntries([png('foto')]), ...livro({ 'foto.png': entrada }) }, comFoto('foto')).length;
confere(comLivro({ data: '2026-01-01', resposta: 'sim' }), 0, 'aprovação completa');
confere(comLivro({ data: '2026-01-01' }), 1, 'aprovação sem a resposta');
confere(comLivro({ data: '2026-01-01', resposta: '  ' }), 1, 'aprovação com a resposta em branco');
confere(aprovacoes({ [`${SPEC_VISUAL}-snapshots/LEIAME.txt`]: 'x' }, comFoto('foto')), [], 'só os .png são referências');

const arquivoDeLinhas = quantas => regra['limite-de-linhas'].verificar('a.js', 'x\n'.repeat(quantas)).length;
confere([arquivoDeLinhas(1000), arquivoDeLinhas(1001)], [0, 1], 'o teto exato passa');

const links = (fonte, outros = {}) => emRepositorio({ 'docs/a.md': fonte, ...outros }, raiz => regra['link-de-doc'].verificar('docs/a.md', fonte, raiz));
confere(links('[x](HTTPS://exemplo.invalid/a) [y](Mailto:a@exemplo.invalid)\n'), [], 'o esquema em maiúsculas é de fora do repositório');
confere(links('<span classname="alvo"></span>\n\n[x](#alvo)\n').length, 1, '`classname` não é uma âncora');
confere(links('[x](b.js#L10) [y](b.js#L10-L12)\n', { 'docs/b.js': 'x\n' }), [], 'âncora de linha, com e sem intervalo');
confere(links('# Uma frase solta\n\n[x](#frase)\n')[0].detalhe.includes('#uma-frase-solta'), true, 'o título que contém o pedido é sugerido');

const LINHA_DE_BASE = 'scripts/regras/linha-de-base.json';
const DE_TAMANHO = 'scripts/ganchos/linha-de-base-de-tamanho.json';
const json = dados => `${JSON.stringify(dados, null, 2)}\n`;

function emUmaPr(arquivos, caso) {
  const { raiz, git, gravar, commit } = raizTemporaria();
  const antes = process.env.REGRAS_PR;
  process.env.REGRAS_PR = '1';
  try {
    gravar(arquivos);
    commit('base');
    const principal = git('rev-parse', '--abbrev-ref', 'HEAD').toString().trim();
    git('checkout', '-q', '-b', 'pr');
    caso({ raiz, git, gravar, commit, principal });
  } finally {
    fs.rmSync(raiz, { recursive: true, force: true });
    if (antes === undefined) delete process.env.REGRAS_PR; else process.env.REGRAS_PR = antes;
  }
}

const BASE_DAS_REGRAS = { 'html-cru': { 'a.js': 1 }, 'dialogo-nativo': { 'b.js': 2 } };
const conferirLinhaDeBase = (raiz, base, arquivo, fonte) => regra['linha-de-base-no-merge'].verificar(arquivo, fonte, raiz, base);

emUmaPr({ [LINHA_DE_BASE]: json(BASE_DAS_REGRAS) }, ({ raiz, principal }) => {
  const mexida = dados => conferirLinhaDeBase(raiz, principal, LINHA_DE_BASE, json(dados)).length;
  confere(mexida({ ...BASE_DAS_REGRAS, 'html-cru': { 'a.js': 1, 'c.js': 9 } }), 1, 'uma entrada acrescentada à mão');
  confere(mexida({ 'html-cru': { 'a.js': 1 } }), 1, 'um grupo inteiro retirado à mão');
});

emUmaPr({ [DE_TAMANHO]: json({ arquivos: { 'v.txt': 5 } }) }, ({ raiz, principal }) => {
  const [achado] = conferirLinhaDeBase(raiz, principal, DE_TAMANHO, json({ arquivos: { 'v.txt': 9 } }));
  confere(/tamanho v\.txt/.test(achado.detalhe), false, 'na linha de base de tamanho o grupo não entra no nome');
});

emUmaPr({ [LINHA_DE_BASE]: json(BASE_DAS_REGRAS) }, ({ raiz, git, gravar, commit, principal }) => {
  git('checkout', '-q', principal);
  gravar({ [LINHA_DE_BASE]: json({ 'html-cru': { 'a.js': 1 } }) });
  commit('a principal anda');
  git('checkout', '-q', 'pr');
  confere(conferirLinhaDeBase(raiz, principal, LINHA_DE_BASE, json(BASE_DAS_REGRAS)), [], 'o que a principal mudou depois não é desta PR');
});

emUmaPr({ 'x.txt': 'x\n' }, ({ raiz, principal }) => {
  confere(conferirLinhaDeBase(raiz, principal, LINHA_DE_BASE, json(BASE_DAS_REGRAS)), [], 'um arquivo de linha de base que a base não tinha');
});

const CONFIGURACAO = 'complemento/configuracao.py';
const VERSOES = 'complemento/versoes.json';
const versao = numero => `VERSAO = "${numero}"\n`;
const DA_CONEXAO = {
  [CONFIGURACAO]: versao('0.4.27'),
  [VERSOES]: json({}),
  'complemento/versoes-reservadas.json': '["0.4.28"]\n',
};

function mexidasNaVersao({ raiz, principal }) {
  return regra['versoes-publicadas'].verificar(VERSOES, fs.readFileSync(`${raiz}/${VERSOES}`, 'utf8'), raiz, principal).length;
}

emUmaPr(DA_CONEXAO, contexto => {
  contexto.gravar({ [CONFIGURACAO]: versao('0.4.28') });
  confere(mexidasNaVersao(contexto), 0, 'só a VERSAO, com um número reservado');
});

emUmaPr(DA_CONEXAO, contexto => {
  contexto.gravar({ [CONFIGURACAO]: versao('0.5.0'), [`fora/${CONFIGURACAO}`]: 'x\n' });
  contexto.commit('Conexão 0.5.0: versão dada no merge');
  confere(mexidasNaVersao(contexto), 1, 'um caminho que só termina como o arquivo da versão não é dele');
});

const SPEC = 'e2e/tests/a.spec.js';
const prazos = (fonte, arquivo = SPEC) => regra['e2e-prazo-maior'].verificar(arquivo, fonte);
confere(prazos('contest.setTimeout(5);\n'), [], 'um objeto que só termina em `test`');
confere(prazos('x({ timeout: 5 });\n', 'e2e/naoplaywright.config.js').length, 1, 'um nome que só termina como o do config');
confere(prazos('x({ timeout: 5 });\n')[0].detalhe.startsWith('timeout: '), true, 'o detalhe diz o nome do prazo');

function contraABase(arquivo, daBase, agora) {
  let achados;
  emUmaPr({ [arquivo]: daBase }, ({ raiz, principal }) => {
    achados = regra['e2e-prazo-maior'].verificar(arquivo, agora, raiz, principal);
  });
  return achados;
}
const doisPrazos = (um, outro) => linhas(`a({ timeout: ${um} });`, `b({ timeout: ${outro} });`);
const subidas = achados => achados.filter(a => a.detalhe.includes('subiu'));
confere(subidas(contraABase(SPEC, doisPrazos(10, 30), doisPrazos(20, 5))), [], 'o maior de hoje não passa o maior da base');
const subiu = contraABase(SPEC, 'a({ timeout: 10 });\n', doisPrazos(40, 5));
confere(subidas(subiu).map(a => a.detalhe.includes('subiu para 40 ms')), [true], 'o detalhe diz o valor');
confere(subiu.map(a => a.linha), [1, 1, 2], 'os achados saem na ordem das linhas');

const CONFIG = 'e2e/playwright.config.js';
const config = (...extras) => linhas('module.exports = {', '  timeout: 30_000,', ...extras, '  retries: 1,', '};');
confere(contraABase(CONFIG, config(), config('  maxretries: 9,')), [], '`maxretries` não é `retries`');

console.log(`test_mutantes_leitores: ${total} provas ok`);
