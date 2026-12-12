'use strict';

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EMAIL_DO_DONO } = require('../ci/autoria.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const ANALISADOR_INSTALADO = path.join(RAIZ, 'scripts', 'regras', 'analisador', 'node_modules');

const ambiente = (email = EMAIL_DO_DONO) => ({
  ...process.env, NODE_PATH: ANALISADOR_INSTALADO, GIT_AUTHOR_NAME: 'n', GIT_AUTHOR_EMAIL: email, GIT_COMMITTER_NAME: 'n', GIT_COMMITTER_EMAIL: email,
});
const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: ambiente(), stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const saida = r => r.stdout + r.stderr;

function clonarComOGancho(remoto, destino, ...opcoes) {
  git(path.dirname(destino), 'clone', '-q', ...opcoes, remoto, destino);
  git(destino, 'config', 'core.hooksPath', __dirname);
}

function cloneDoPrePush() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-pre-push-'));
  const remoto = path.join(pasta, 'remoto.git');
  const trabalho = path.join(pasta, 'trabalho');
  git(pasta, 'clone', '-q', '--bare', RAIZ, remoto);
  git(remoto, 'update-ref', 'refs/heads/main', git(RAIZ, 'rev-parse', 'HEAD'));
  clonarComOGancho(remoto, trabalho);
  git(trabalho, 'checkout', '-q', '-B', 'main', 'origin/main');
  git(trabalho, 'config', 'user.name', 'n');
  git(trabalho, 'config', 'user.email', EMAIL_DO_DONO);

  const escrever = (arquivo, texto) => {
    fs.mkdirSync(path.dirname(path.join(trabalho, arquivo)), { recursive: true });
    fs.writeFileSync(path.join(trabalho, arquivo), texto);
  };
  return {
    pasta,
    remoto,
    trabalho,
    escrever,
    commitar(arquivo, texto, email) {
      escrever(arquivo, texto);
      git(trabalho, 'add', '-A');
      execFileSync('git', ['commit', '-q', '-m', `muda ${arquivo}`], { cwd: trabalho, env: ambiente(email) });
    },
    empurrar: (...args) => spawnSync('git', ['push', ...args], { cwd: trabalho, encoding: 'utf8', env: ambiente() }),
    noRemoto: branch => spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: remoto }).status === 0,
    apagar: () => fs.rmSync(pasta, { recursive: true, force: true }),
  };
}

module.exports = { RAIZ, ambiente, clonarComOGancho, cloneDoPrePush, git, saida };
