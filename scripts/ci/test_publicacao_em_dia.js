'use strict';

const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { avaliarTodos, emDia, pendente, desconhecido, corpoDaIssue, TITULO_DA_ISSUE, PRAZO_EM_HORAS } = require('./publicacao-decisao.js');
const { entraNoPacote, conferir, atualizarAIssue } = require('./publicacao-em-dia.js');

const HORA = 3600 * 1000;
const AGORA = Date.UTC(2026, 11, 12, 8, 45);
const horasAtras = horas => Math.floor((AGORA - horas * HORA) / 1000);

assert.strictEqual(PRAZO_EM_HORAS, 24);
assert.strictEqual(TITULO_DA_ISSUE, 'Publicação atrasada');
const dentro = avaliarTodos([pendente('a', 'd', AGORA - 23.9 * HORA, 'x')], AGORA);
assert(dentro.passou && !dentro.atrasados.length, 'até 24 h não falha');
const fora = avaliarTodos([pendente('a', 'd', AGORA - 24.1 * HORA, 'x'), emDia('b', 'ok')], AGORA);
assert(!fora.passou && fora.atrasados.length === 1, 'passou de 24 h: falha');
const sem = avaliarTodos([desconhecido('a', 'sem rede', 'x')], AGORA);
assert(!sem.passou && sem.desconhecidos.length === 1, 'o que não deu para conferir também falha: um check que não confere não pode passar');
assert(corpoDaIssue(fora, 'https://x/runs/1').includes('ATRASADO há 24 h'));

for (const caminho of ['manifest.json', 'background.js', 'lib/a.js', 'painel/p.html', 'conexao/perpetualminer.ankiaddon', 'veio/x.js']) assert(entraNoPacote(caminho), caminho);
for (const caminho of ['docs/a.md', 'e2e/t.js', 'scripts/a.js', 'complemento/a.py', 'relato/worker/src/a.mjs', 'testes/t.js', 'README.md', 'test_x.js']) assert(!entraNoPacote(caminho), caminho);

function repositorio() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-em-dia-'));
  const git = (...args) => execFileSync('git', ['-C', pasta, ...args], { encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  git('init', '-q', '-b', 'main');
  const commitar = (arquivos, horas, assunto) => {
    for (const [nome, texto] of Object.entries(arquivos)) {
      fs.mkdirSync(path.dirname(path.join(pasta, nome)), { recursive: true });
      fs.writeFileSync(path.join(pasta, nome), texto);
    }
    git('add', '-A');
    const data = `${horasAtras(horas)} +0000`;
    execFileSync('git', ['-C', pasta, 'commit', '-q', '-m', assunto], { env: { ...process.env, GIT_AUTHOR_DATE: data, GIT_COMMITTER_DATE: data, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } });
    return git('rev-parse', 'HEAD');
  };
  return { git, commitar, pasta };
}

function ambienteDe(repo, { versaoNoAnkiWeb = '0.4.58', publicadoNoRelato = { commit: null }, issue = {} } = {}) {
  return {
    git: (...args) => repo.git(...args),
    gitOk: (...args) => spawnSync('git', ['-C', repo.pasta, ...args]).status === 0,
    versaoNoAnkiWeb: async () => {
      if (versaoNoAnkiWeb instanceof Error) throw versaoNoAnkiWeb;
      return { versao: versaoNoAnkiWeb };
    },
    versaoDoRelato: async () => {
      if (publicadoNoRelato instanceof Error) throw publicadoNoRelato;
      return publicadoNoRelato;
    },
    enderecoDoRelato: 'https://relato.exemplo',
    agora: () => AGORA,
    urlDaExecucao: 'https://github.com/dono/repo/actions/runs/5',
    issue,
  };
}
const config = versao => `VERSAO = "${versao}"\n`;
const item = (resultado, parte) => resultado.avaliados.find(avaliado => avaliado.nome.includes(parte));

const BASE = { 'complemento/configuracao.py': config('0.4.57'), 'relato/worker/src/a.mjs': 'a', 'lib/a.js': 'a', 'manifest.json': '{}' };

function repositorioEmDia() {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 100, 'tudo');
  const enviada = repo.git('rev-parse', 'HEAD');
  repo.git('tag', 'extensao/v5.0.1');
  repo.commitar({ 'docs/nota.md': 'só texto' }, 50, 'doc');
  return { repo, enviada };
}

async function tudoEmDia() {
  const { repo, enviada } = repositorioEmDia();
  const ok = await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: enviada } }));
  assert(ok.passou, JSON.stringify(ok.avaliados));
  assert(ok.avaliados.every(avaliado => avaliado.estado === 'em-dia'));
  return ok;
}

function repositorioComTudoAtrasado() {
  const repo = repositorio();
  repo.commitar(BASE, 200, 'base');
  const velha = repo.git('rev-parse', 'HEAD');
  repo.git('tag', 'extensao/v5.0.1');
  repo.commitar({ 'complemento/configuracao.py': config('0.4.58') }, 30, 'Conexão 0.4.58: versão dada no merge');
  repo.commitar({ 'relato/worker/src/a.mjs': 'b' }, 28, 'worker novo');
  repo.commitar({ 'lib/a.js': 'b' }, 26, 'extensão nova');
  return { repo, velha };
}

async function tudoAtrasado() {
  const { repo, velha } = repositorioComTudoAtrasado();
  const resultado = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.57', publicadoNoRelato: { commit: velha } }));
  assert(!resultado.passou);
  assert.strictEqual(resultado.atrasados.length, 3, JSON.stringify(resultado.avaliados));
  assert(Math.abs(item(resultado, 'AnkiWeb').horas - 30) < 0.1, 'o relógio do AnkiWeb começa no commit que deu a versão');
  assert(Math.abs(item(resultado, 'relatos').horas - 28) < 0.1, 'o do Worker, no primeiro commit dele que não foi publicado');
  assert(Math.abs(item(resultado, 'Chrome').horas - 26) < 0.1, 'o da extensão, no primeiro commit dela depois da última versão enviada');
  assert(item(resultado, 'AnkiWeb').detalhe.includes('0.4.58'));
  assert(item(resultado, 'AnkiWeb').detalhe.includes('0.4.57'));
  const corpo = corpoDaIssue(resultado, 'https://x/runs/1');
  for (const quem of ['Conexão com o Anki no AnkiWeb', 'Servidor de relatos', 'Extensão na Chrome Web Store']) assert(corpo.includes(`- ${quem}: ATRASADO`), `${quem}:\n${corpo}`);
  return resultado;
}

async function pendenteDentroDoPrazo() {
  const repo = repositorio();
  repo.commitar(BASE, 200, 'base');
  const antiga = repo.git('rev-parse', 'HEAD');
  repo.git('tag', 'extensao/v5.0.1');
  repo.commitar({ 'complemento/configuracao.py': config('0.4.58'), 'relato/worker/src/a.mjs': 'b', 'lib/a.js': 'b' }, 5, 'tudo há 5 h');
  const naFolga = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: '0.4.57', publicadoNoRelato: { commit: antiga } }));
  assert(naFolga.passou);
  assert(naFolga.avaliados.every(avaliado => avaliado.estado === 'pendente'), 'pendente há 5 h ainda está no prazo');
  return naFolga;
}

async function oQueOWorkerNaoPublicaNaoConta() {
  const repo = repositorio();
  repo.commitar({ ...BASE, 'complemento/configuracao.py': config('0.4.58') }, 100, 'base');
  const publicado = repo.git('rev-parse', 'HEAD');
  repo.commitar({ 'relato/worker/test/test_a.mjs': 'x', 'relato/worker/LEIA-ME.md': 'x' }, 60, 'só teste e leia-me do worker');
  const emDiaComTeste = await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: publicado } }));
  assert.strictEqual(item(emDiaComTeste, 'relatos').estado, 'em-dia', 'teste e leia-me do Worker não são código publicado');
  const nunca = item(await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: null } })), 'relatos');
  assert(nunca.atrasado);
  assert.match(nunca.detalhe, /nunca foi publicado/, 'um Worker que não diz o commit conta como nunca publicado');
  const deOutroRepo = item(await conferir(ambienteDe(repo, { publicadoNoRelato: { commit: 'f'.repeat(40) } })), 'relatos');
  assert(deOutroRepo.atrasado, 'um commit que a main não conhece não vale como publicado');
  return repo;
}

async function semConseguirLerOCheckFalha(repo) {
  const semRede = await conferir(ambienteDe(repo, { versaoNoAnkiWeb: new Error('sem rede'), publicadoNoRelato: new Error('respondeu 521') }));
  assert(!semRede.passou);
  assert.strictEqual(semRede.desconhecidos.length, 2, 'sem conseguir ler o AnkiWeb nem o Worker, o check falha em vez de passar calado');
  assert(item(semRede, 'AnkiWeb').detalhe.includes('sem rede'));
  assert(item(semRede, 'relatos').detalhe.includes('521'));
}

function aIssueSegueOResultado({ ok, atrasado, naFolga }) {
  const chamadas = [];
  const emissor = aberta => ({ aberta: () => aberta, criar: corpo => chamadas.push(['criar', corpo]), atualizar: (n, corpo) => chamadas.push(['atualizar', n, corpo]), fechar: (n, c) => chamadas.push(['fechar', n, c]) });
  const comIssue = aberta => ({ issue: emissor(aberta), urlDaExecucao: 'https://x/runs/1' });
  atualizarAIssue(atrasado, comIssue(null));
  atualizarAIssue(atrasado, comIssue(12));
  atualizarAIssue(naFolga, comIssue(null));
  atualizarAIssue(ok, comIssue(null));
  atualizarAIssue(ok, comIssue(12));
  const resumo = chamadas.map(([quem, numero]) => (typeof numero === 'number' ? `${quem} ${numero}` : quem));
  assert.deepStrictEqual(resumo, ['criar', 'atualizar 12', 'fechar 12'], 'abre uma, atualiza a aberta, fecha quando volta ao dia; no prazo ou em dia, sem issue aberta, não faz nada');
}

async function principal() {
  const ok = await tudoEmDia();
  const atrasado = await tudoAtrasado();
  const naFolga = await pendenteDentroDoPrazo();
  const repo = await oQueOWorkerNaoPublicaNaoConta();
  await semConseguirLerOCheckFalha(repo);
  aIssueSegueOResultado({ ok, atrasado, naFolga });
  console.log('publicacao-em-dia: ok');
}

principal().catch(erro => {
  console.error(erro);
  process.exit(1);
});
