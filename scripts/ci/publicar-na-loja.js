#!/usr/bin/env node
'use strict';

const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { conferir } = require('./commit-verde.js');
const { executarGh } = require('./gh.js');
const { segredosQueFaltam, criarCliente } = require('./loja-api.js');
const { proximaVersao, nomeDaTag, ultimaEnviada, decidir, PREFIXO_DA_TAG } = require('./loja-decisao.js');

const RAIZ = path.resolve(__dirname, '..', '..');

const PONTA_DA_MAIN = 'origin/main';

const refAvaliada = env => (env.CWS_SO_DECIDIR === '1' && env.GITHUB_EVENT_NAME === 'pull_request' ? PONTA_DA_MAIN : 'HEAD');

function lerGit({ raiz = RAIZ, ref = 'HEAD' } = {}) {
  const git = (...args) => execFileSync('git', ['-C', raiz, ...args], { encoding: 'utf8' }).trim();
  const nomes = git('tag', '--list', '--merged', ref, `${PREFIXO_DA_TAG}*`).split('\n').filter(Boolean);
  return {
    headSha: git('rev-parse', ref),
    verde: conferir({ raiz, modo: 'exigir', ref }),
    tags: nomes.map(nome => ({ nome, sha: git('rev-list', '-n', '1', nome) })),
  };
}

function empacotar(versao) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-loja-'));
  const ambiente = { ...process.env };
  delete ambiente.PM_COMMIT_VERDE;
  execFileSync('node', [path.join(RAIZ, 'scripts', 'empacotar-extensao.mjs'), '--saida', pasta, '--versao', versao], { env: ambiente, stdio: ['ignore', 'inherit', 'inherit'] });
  return path.join(pasta, `perpetualminer-${versao}.zip`);
}

function criarRelease({ versao, sha, zip, anterior }) {
  const notas = anterior ? ['--notes-start-tag', nomeDaTag(anterior)] : [];
  executarGh([
    'release', 'create', nomeDaTag(versao), zip, '--target', sha, '--title', `Extensão ${versao}`, '--generate-notes', ...notas,
  ], { stdio: ['ignore', 'inherit', 'inherit'] });
}

const manifestoDaRaiz = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'manifest.json'), 'utf8'));

async function enviarEPublicar({ loja, versao, sha, ultima, ambiente }) {
  const zip = ambiente.empacotar(versao);
  await loja.enviar(fs.readFileSync(zip));
  const estado = await loja.publicar();
  ambiente.criarRelease({ versao, sha, zip, anterior: ultima?.versao });
  return estado;
}

function resultadoDoSoDecidir({ decisao, versao, ref, headSha }) {
  const texto = decisao.publicar ? `publicaria a versão ${versao} (${decisao.motivo})` : decisao.motivo;
  return {
    publicou: false,
    soDecidir: true,
    motivo: `nada foi enviado, tag nem release criados. Avaliado: ${ref} em ${headSha.slice(0, 7)}. Decisão: ${texto}`,
  };
}

async function executar({ env, ambiente }) {
  const faltam = segredosQueFaltam(env);
  if (faltam.length) throw new Error(`faltam segredos do repositório para publicar na loja: ${faltam.join(', ')} (como obtê-los: docs/loja/publicacao.md)`);
  const loja = ambiente.loja ?? criarCliente({ env });
  const ref = refAvaliada(env);
  const { headSha, verde, tags } = ambiente.lerGit({ ref });
  const ultima = ultimaEnviada(tags);
  const estadoDaLoja = await loja.estado();
  const situacao = { headSha, verde, ultima, emRevisao: estadoDaLoja.emRevisao };
  const decisao = decidir(situacao);
  const versao = proximaVersao([ambiente.manifesto().version, ultima?.versao, estadoDaLoja.versaoPublicada, estadoDaLoja.versaoSubmetida]);
  if (env.CWS_SO_DECIDIR === '1') return resultadoDoSoDecidir({ decisao, versao, ref, headSha });
  if (!decisao.publicar) return { publicou: false, motivo: decisao.motivo };
  const estado = await enviarEPublicar({ loja, versao, sha: headSha, ultima, ambiente });
  return { publicou: true, versao, motivo: `a versão ${versao} foi enviada à loja (${estado}) a partir de ${headSha.slice(0, 7)}` };
}

function registrar(resultado) {
  const rotulo = resultado.publicou ? 'Publicado' : (resultado.soDecidir ? 'Só decidir' : 'Não publicado');
  const linha = `${rotulo}: ${resultado.motivo}`;
  console.log(linha);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Publicação na Chrome Web Store\n\n${linha}\n`);
}

module.exports = { executar, criarRelease, lerGit };

if (require.main === module) {
  executar({ env: process.env, ambiente: { lerGit, empacotar, criarRelease, manifesto: manifestoDaRaiz } }).then(registrar, erro => {
    console.error(erro.message);
    process.exit(1);
  });
}
