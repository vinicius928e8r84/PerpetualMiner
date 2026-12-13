'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const SCRIPT = process.env.PM_SCRIPT_DA_LANDING || path.join(RAIZ, 'scripts', 'site', 'publicar-a-landing.sh');
const LISTA = 'scripts/site/arvore-da-landing.txt';
const IDENTIDADE = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

const pastaTemporaria = nome => fs.mkdtempSync(path.join(os.tmpdir(), `pm-landing-${nome}-`));
const lerLista = texto => texto.split('\n').map(linha => linha.trim()).filter(linha => linha && !linha.startsWith('#')).map(linha => {
  const [repositorio, origem, aonde] = linha.split(/\s+/);
  return { repositorio, origem, aonde };
});
const listaDaRaiz = () => lerLista(fs.readFileSync(path.join(RAIZ, LISTA), 'utf8'));

function clone(nome, arquivos) {
  const pasta = pastaTemporaria(nome);
  const git = (...args) => execFileSync('git', ['-C', pasta, ...args], { encoding: 'utf8', env: { ...process.env, ...IDENTIDADE } }).trim();
  git('init', '-q', '-b', 'main');
  const commitar = novos => {
    for (const [caminho, conteudo] of Object.entries(novos)) {
      fs.mkdirSync(path.dirname(path.join(pasta, caminho)), { recursive: true });
      fs.writeFileSync(path.join(pasta, caminho), conteudo);
    }
    git('add', '-A');
    git('commit', '-q', '-m', 'c');
    return git('rev-parse', 'HEAD');
  };
  commitar(arquivos);
  return { pasta, git, commitar };
}

function arquivosReaisDaMain() {
  const arquivos = { [LISTA]: fs.readFileSync(path.join(RAIZ, LISTA)) };
  for (const { repositorio, origem } of listaDaRaiz()) if (repositorio === 'main') arquivos[origem] = fs.readFileSync(path.join(RAIZ, origem));
  return arquivos;
}

const arquivosDoSite = () => ({ 'privacidade/index.html': '<html>política</html>\n' });

function publicar({ main, destino, site, ambiente = {} }) {
  const argumentos = [main.pasta, destino, ...(site ? [site.pasta] : [])];
  const resultado = spawnSync('bash', [SCRIPT, ...argumentos], { encoding: 'utf8', env: { ...process.env, ...ambiente } });
  return { ...resultado, saida: `${resultado.stdout}${resultado.stderr}` };
}

const lerNoDestino = (destino, arquivo) => fs.readFileSync(path.join(destino, arquivo), 'utf8');
const listarArquivos = pasta => fs.readdirSync(pasta, { recursive: true }).filter(nome => fs.statSync(path.join(pasta, nome)).isFile()).sort();

function aArvoreExataVaiParaODestino() {
  const main = clone('main', arquivosReaisDaMain());
  const site = clone('site', arquivosDoSite());
  const destino = path.join(pastaTemporaria('destino'), 'www');
  const publicacao = publicar({ main, destino, site });
  assert.strictEqual(publicacao.status, 0, publicacao.saida);
  const esperados = listaDaRaiz().map(({ aonde }) => aonde).concat('versao.json').sort();
  assert.deepStrictEqual(listarArquivos(destino), esperados, 'no ar fica a lista e mais nada: os arquivos da lista e o versao.json');
  assert.strictEqual(lerNoDestino(destino, 'sobre/index.html'), fs.readFileSync(path.join(RAIZ, 'preview', 'site', 'sobre.html'), 'utf8'), 'a página inicial no ar é a da main, byte a byte');
  assert.strictEqual(lerNoDestino(destino, 'privacidade/index.html'), '<html>política</html>\n');
  assert.strictEqual(lerNoDestino(destino, 'privacy/index.html'), '<html>política</html>\n', 'o endereço /privacy/ também serve a política');
  const versao = JSON.parse(lerNoDestino(destino, 'versao.json'));
  assert.deepStrictEqual(versao, { commit: main.git('rev-parse', 'HEAD'), site: site.git('rev-parse', 'HEAD') });
  assert.strictEqual(fs.statSync(path.join(destino, 'sobre', 'index.html')).mode & 0o777, 0o644, 'o nginx lê o arquivo: 644');
  assert.strictEqual(fs.statSync(path.join(destino, 'sobre')).mode & 0o777, 0o755, 'e entra na pasta: 755');
  return { main, site, destino };
}

function rodarDeNovoNaoMexeEmNada({ main, site, destino }) {
  const antes = fs.statSync(path.join(destino, 'sobre', 'index.html')).mtimeMs;
  const versaoAntes = fs.statSync(path.join(destino, 'versao.json')).mtimeMs;
  const depoisDeUmTempo = new Date(Date.now() + 5000);
  for (const arquivo of listarArquivos(destino)) fs.utimesSync(path.join(destino, arquivo), depoisDeUmTempo, depoisDeUmTempo);
  const segunda = publicar({ main, destino, site });
  assert.strictEqual(segunda.status, 0, segunda.saida);
  assert.strictEqual(segunda.stdout.replace(/^publicar-a-landing:.*\n/m, ''), '', `a segunda rodada sem commit novo não copia nada:\n${segunda.stdout}`);
  assert.strictEqual(fs.statSync(path.join(destino, 'sobre', 'index.html')).mtimeMs, depoisDeUmTempo.getTime(), 'o Last-Modified de quem não mudou fica quieto');
  assert.ok(antes <= depoisDeUmTempo.getTime() && versaoAntes <= depoisDeUmTempo.getTime());
}

function umCommitNovoChegaAoAr({ main, site, destino }) {
  const novo = main.commitar({ 'preview/site/sobre.html': '<html>nova página</html>\n' });
  assert.strictEqual(publicar({ main, destino, site }).status, 0);
  assert.strictEqual(lerNoDestino(destino, 'sobre/index.html'), '<html>nova página</html>\n');
  assert.strictEqual(JSON.parse(lerNoDestino(destino, 'versao.json')).commit, novo, 'o versao.json acompanha o commit que foi ao ar');
}

function naoApagaOQueNaoELista({ main, site, destino }) {
  fs.writeFileSync(path.join(destino, 'robots-do-dono.txt'), 'meu');
  fs.mkdirSync(path.join(destino, 'veio', 'fontes'), { recursive: true });
  fs.writeFileSync(path.join(destino, 'veio', 'fontes', 'antiga.woff2'), 'antiga');
  fs.rmSync(path.join(destino, 'site', 'site.css'));
  assert.strictEqual(publicar({ main, destino, site }).status, 0);
  assert.strictEqual(lerNoDestino(destino, 'robots-do-dono.txt'), 'meu', 'o que o destino tem e a lista não cita fica onde está');
  assert.strictEqual(lerNoDestino(destino, 'veio/fontes/antiga.woff2'), 'antiga', 'também dentro das pastas que a lista usa');
  assert.ok(fs.existsSync(path.join(destino, 'site', 'site.css')), 'e o que a lista cita e sumiu volta');
}

function cloneSujoNaoPublicaNada() {
  const main = clone('sujo', arquivosReaisDaMain());
  const destino = path.join(pastaTemporaria('sujo-destino'), 'www');
  fs.appendFileSync(path.join(main.pasta, 'preview', 'site', 'sobre.html'), '<!-- não commitado -->');
  const recusada = publicar({ main, destino });
  assert.notStrictEqual(recusada.status, 0);
  assert.match(recusada.saida, /mudança não commitada/);
  assert.ok(!fs.existsSync(destino), 'recusou antes de escrever qualquer coisa');
}

function arquivoDaListaForaDoCommitNaoPublicaNada() {
  const arquivos = arquivosReaisDaMain();
  delete arquivos['veio/tokens.css'];
  const main = clone('faltando', arquivos);
  const destino = path.join(pastaTemporaria('faltando-destino'), 'www');
  const recusada = publicar({ main, destino });
  assert.notStrictEqual(recusada.status, 0);
  assert.match(recusada.saida, /'veio\/tokens\.css' não está no commit/);
  assert.ok(!fs.existsSync(destino), 'com um arquivo da lista faltando nada vai ao ar, nem a metade da árvore');
}

function semOCloneDoSiteAPoliticaFicaComoEstava() {
  const main = clone('sem-site', arquivosReaisDaMain());
  const destino = path.join(pastaTemporaria('sem-site-destino'), 'www');
  fs.mkdirSync(path.join(destino, 'privacidade'), { recursive: true });
  fs.writeFileSync(path.join(destino, 'privacidade', 'index.html'), 'política de antes');
  const publicacao = publicar({ main, destino });
  assert.strictEqual(publicacao.status, 0, publicacao.saida);
  assert.strictEqual(lerNoDestino(destino, 'privacidade/index.html'), 'política de antes');
  assert.ok(!fs.existsSync(path.join(destino, 'privacy')), 'sem o clone do site, só o que veio da main entra');
  assert.strictEqual(JSON.parse(lerNoDestino(destino, 'versao.json')).site, null, 'e o versao.json diz que o site não foi usado');
}

function oVersaoJsonSoChegaDepoisDeTodoOResto() {
  const main = clone('ordem', arquivosReaisDaMain());
  const bin = pastaTemporaria('bin');
  const registro = path.join(bin, 'chamadas.txt');
  const verdadeiro = execFileSync('which', ['rsync'], { encoding: 'utf8' }).trim();
  fs.writeFileSync(path.join(bin, 'rsync'), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${registro}"\nexec "${verdadeiro}" "$@"\n`, { mode: 0o755 });
  const destino = path.join(pastaTemporaria('ordem-destino'), 'www');
  const publicacao = publicar({ main, destino, ambiente: { PATH: `${bin}:${process.env.PATH}` } });
  assert.strictEqual(publicacao.status, 0, publicacao.saida);
  const chamadas = fs.readFileSync(registro, 'utf8').trim().split('\n');
  assert.strictEqual(chamadas.length, 2, 'a árvore numa chamada e o versao.json noutra');
  assert.ok(!/versao\.json/.test(chamadas[0]) && /versao\.json/.test(chamadas[1]), 'o versao.json vai na última chamada: nunca diz uma versão que ainda não está inteira no ar');
}

function aListaPrecisaDeDoisArgumentosEUmDestinoQueVale() {
  assert.strictEqual(spawnSync('bash', [SCRIPT, 'so-um'], { encoding: 'utf8' }).status, 2);
  const main = clone('destino-vazio', arquivosReaisDaMain());
  assert.notStrictEqual(publicar({ main, destino: '/' }).status, 0, 'a raiz do disco não é destino');
  assert.notStrictEqual(publicar({ main, destino: '' }).status, 0, 'destino vazio não é destino');
}

function aListaTemTudoQueAsPaginasPedem() {
  const lista = listaDaRaiz();
  const naLista = new Set(lista.map(({ aonde }) => aonde));
  const tokens = fs.readFileSync(path.join(RAIZ, 'veio', 'tokens.css'), 'utf8');
  const pedidos = new Set([...tokens.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map(achado => `veio/${achado[1]}`));
  assert.ok(pedidos.size >= 5, 'o teste leu os url() do tokens.css');
  const paginasDaMain = lista.filter(({ repositorio, aonde }) => repositorio === 'main' && aonde.endsWith('/index.html'));
  assert.ok(paginasDaMain.length >= 1, 'o teste achou a página inicial na lista');
  for (const { origem } of paginasDaMain) {
    const html = fs.readFileSync(path.join(RAIZ, origem), 'utf8');
    for (const [, endereco] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) pedidos.add(endereco.endsWith('/') ? `${endereco.slice(1)}index.html` : endereco.slice(1));
  }
  for (const pedido of pedidos) assert.ok(naLista.has(pedido), `uma página ou o tokens.css pede /${pedido} e a lista de arquivos da landing não o leva ao ar`);
  for (const { origem } of lista.filter(item => item.repositorio === 'main')) assert.ok(fs.existsSync(path.join(RAIZ, origem)), `${origem} está na lista e não existe na main`);
}

function oIndexNoArRedirecionaParaSobre() {
  assert.match(fs.readFileSync(path.join(RAIZ, 'scripts', 'site', 'index.html'), 'utf8'), /url=\/sobre\//);
}

const rodada = aArvoreExataVaiParaODestino();
rodarDeNovoNaoMexeEmNada(rodada);
umCommitNovoChegaAoAr(rodada);
naoApagaOQueNaoELista(rodada);
cloneSujoNaoPublicaNada();
arquivoDaListaForaDoCommitNaoPublicaNada();
semOCloneDoSiteAPoliticaFicaComoEstava();
oVersaoJsonSoChegaDepoisDeTodoOResto();
aListaPrecisaDeDoisArgumentosEUmDestinoQueVale();
aListaTemTudoQueAsPaginasPedem();
oIndexNoArRedirecionaParaSobre();
console.log('publicar-a-landing: ok');
