#!/usr/bin/env node
'use strict';

const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');

const USO = `uso: node scripts/empurrar-a-versao.js

Empurra para a main do GitHub o commit "Conexão X.Y.Z: versão dada no merge" que o complemento/versao_no_merge.py acabou de fazer.
A main local tem de estar um commit só à frente da origin/main, e esse commit tem de ser o de versão; senão não empurra nada.
Com PM_APP_DA_VERSAO_ID (o App ID) e PM_APP_DA_VERSAO_CHAVE (o caminho da chave privada .pem) no ambiente, empurra com um token
de instalação do GitHub App da versão, o único que o ruleset da main deixa pular os checks; a chave fica só nesta máquina.
Sem as duas, empurra com o git push origin main de sempre.`;

const ASSUNTO = /^Conexão \d+(?:\.\d+)*: versão dada no merge$/;
const API = 'https://api.github.com';
const VARIAVEL_DO_ID = 'PM_APP_DA_VERSAO_ID';
const VARIAVEL_DA_CHAVE = 'PM_APP_DA_VERSAO_CHAVE';
const CABECALHO_DO_GITHUB = 'http.https://github.com/.extraheader';

class Recusa extends Error {}

const base64url = dados => Buffer.from(dados).toString('base64url');

function jwtDoApp(id, pem, agora) {
  const cabecalho = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = base64url(JSON.stringify({ iat: agora - 60, exp: agora + 540, iss: String(id) }));
  const assinatura = crypto.sign('RSA-SHA256', Buffer.from(`${cabecalho}.${corpo}`), crypto.createPrivateKey(pem));
  return `${cabecalho}.${corpo}.${base64url(assinatura)}`;
}

async function pedirAoGithub(metodo, caminho, jwt, corpo) {
  const resposta = await fetch(`${API}${caminho}`, {
    method: metodo,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${jwt}`,
      'User-Agent': 'perpetualminer-empurrar-a-versao',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const lido = await resposta.json().catch(() => ({}));
  if (!resposta.ok) throw new Recusa(`o GitHub respondeu ${resposta.status} a ${metodo} ${caminho}: ${lido.message || 'sem mensagem'}`);
  return lido;
}

async function tokenDeInstalacao({ id, pem, dono, repo, pedir, agora }) {
  const jwt = jwtDoApp(id, pem, agora);
  const instalacao = await pedir('GET', `/repos/${dono}/${repo}/installation`, jwt);
  const acesso = await pedir('POST', `/app/installations/${instalacao.id}/access_tokens`, jwt, { repositories: [repo], permissions: { contents: 'write' } });
  return acesso.token;
}

function donoERepo(url) {
  const achado = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url);
  if (!achado) throw new Recusa(`a origin (${url}) não é um repositório do GitHub; o App da versão só empurra para lá`);
  return { dono: achado[1], repo: achado[2] };
}

function ambienteComToken(ambiente, token) {
  const ja = Number(ambiente.GIT_CONFIG_COUNT || 0);
  const basico = Buffer.from(`x-access-token:${token}`).toString('base64');
  return {
    ...ambiente,
    GIT_CONFIG_COUNT: String(ja + 2),
    [`GIT_CONFIG_KEY_${ja}`]: CABECALHO_DO_GITHUB,
    [`GIT_CONFIG_VALUE_${ja}`]: '',
    [`GIT_CONFIG_KEY_${ja + 1}`]: CABECALHO_DO_GITHUB,
    [`GIT_CONFIG_VALUE_${ja + 1}`]: `AUTHORIZATION: basic ${basico}`,
  };
}

function credenciaisDoApp(ambiente, lerArquivo) {
  const id = ambiente[VARIAVEL_DO_ID];
  const chave = ambiente[VARIAVEL_DA_CHAVE];
  if (!id && !chave) return null;
  if (!id || !chave) throw new Recusa(`${VARIAVEL_DO_ID} e ${VARIAVEL_DA_CHAVE} vão juntas: falta ${id ? VARIAVEL_DA_CHAVE : VARIAVEL_DO_ID}`);
  try {
    return { id, pem: lerArquivo(chave) };
  } catch (erro) {
    throw new Recusa(`não li a chave privada do App em ${VARIAVEL_DA_CHAVE}: ${erro.code || erro.message}`);
  }
}

function conferirAMain(git) {
  const ramo = git(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (ramo !== 'main') throw new Recusa(`o HEAD está em "${ramo}"; a versão sai da main`);
  git(['fetch', '--quiet', 'origin', 'main']);
  if (git(['rev-list', '--count', 'main..origin/main']) !== '0') throw new Recusa('a origin/main tem commits que a main local não tem: rode git pull e dê a versão de novo');
}

function assuntoDoUnicoCommit(git, aFrente) {
  if (aFrente > 1) throw new Recusa(`a main está ${aFrente} commits à frente da origin/main; a versão empurra só o commit de versão`);
  const assunto = git(['log', '-1', '--format=%s', 'main']);
  if (!ASSUNTO.test(assunto)) throw new Recusa(`o commit à frente da origin/main é "${assunto}", não "Conexão X.Y.Z: versão dada no merge"`);
  return assunto;
}

function commitDeVersao(git) {
  conferirAMain(git);
  const aFrente = Number(git(['rev-list', '--count', 'origin/main..main']));
  return aFrente === 0 ? null : assuntoDoUnicoCommit(git, aFrente);
}

async function empurrar({ git, ambiente = process.env, pedir = pedirAoGithub, agora = Math.floor(Date.now() / 1000), lerArquivo = caminho => fs.readFileSync(caminho, 'utf8') }) {
  const app = credenciaisDoApp(ambiente, lerArquivo);
  const assunto = commitDeVersao(git);
  if (!assunto) return 'nada a empurrar: a main está igual à origin/main';
  if (!app) {
    git(['push', 'origin', 'main']);
    return `empurrado com o git push origin main: ${assunto}`;
  }
  const { dono, repo } = donoERepo(git(['remote', 'get-url', 'origin']));
  const token = await tokenDeInstalacao({ ...app, dono, repo, pedir, agora });
  git(['push', `https://github.com/${dono}/${repo}.git`, 'main:main'], ambienteComToken(ambiente, token));
  git(['fetch', '--quiet', 'origin', 'main']);
  return `empurrado com o GitHub App da versão (App ID ${app.id}): ${assunto}`;
}

const gitDe = raiz => (args, env = process.env) => execFileSync('git', args, { cwd: raiz, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length) {
    console.log(USO);
    process.exit(['--help', '-h'].includes(args[0]) && args.length === 1 ? 0 : 2);
  }
  const raiz = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  empurrar({ git: gitDe(raiz) }).then(linha => console.log(linha), erro => {
    console.error(erro instanceof Recusa ? `não empurrei: ${erro.message}` : erro);
    process.exit(1);
  });
}

module.exports = { empurrar, pedirAoGithub, jwtDoApp, tokenDeInstalacao, donoERepo, ambienteComToken, gitDe, Recusa };
