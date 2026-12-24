'use strict';

const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { conferirComAMain } = require('./origem.js');

const ARQUIVOS = ['ficha.txt', 'imagem.png'];
const git = (pasta, ...args) => execFileSync('git', ['-C', pasta, '-c', 'user.name=t', '-c', 'user.email=t@exemplo.test', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', stdio: 'pipe' });

function commitar(pasta, arquivo, texto) {
  fs.writeFileSync(path.join(pasta, arquivo), texto);
  git(pasta, 'add', '-A');
  git(pasta, 'commit', '-qm', arquivo);
}

function comUmClone(agir) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-origem-'));
  const [loja, clone] = ['loja', 'clone'].map(nome => path.join(pasta, nome));
  try {
    execFileSync('git', ['init', '-q', '-b', 'main', loja]);
    for (const arquivo of ARQUIVOS) commitar(loja, arquivo, 'um');
    execFileSync('git', ['clone', '-q', loja, clone]);
    return agir({ loja, clone });
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

const conferir = clone => conferirComAMain(clone, ARQUIVOS);

comUmClone(({ loja, clone }) => {
  conferir(clone);
  commitar(loja, 'outro.txt', 'nada com a ficha');
  conferir(clone);
  commitar(loja, 'ficha.txt', 'dois');
  assert.throws(() => conferir(clone), /não é a de origin\/main.*ficha\.txt.*git pull --ff-only/s, 'clone velho, sem ninguém ter rodado o fetch');
  git(clone, 'pull', '-q', '--ff-only');
  conferir(clone);
  fs.writeFileSync(path.join(clone, 'imagem.png'), 'editada');
  assert.throws(() => conferir(clone), /imagem\.png/, 'arquivo editado sem commit');
  git(clone, 'commit', '-qam', 'local');
  assert.throws(() => conferir(clone), /imagem\.png/, 'commit que a main não tem');
  git(clone, 'reset', '-q', '--hard', 'origin/main');
  fs.rmSync(path.join(clone, 'ficha.txt'));
  assert.throws(() => conferir(clone), /ficha\.txt/, 'arquivo apagado');
});

comUmClone(({ loja, clone }) => {
  fs.rmSync(loja, { recursive: true });
  assert.throws(() => conferir(clone), /não consegui buscar a main/, 'sem buscar a main não dá para conferir');
});

console.log('ok test_origem');
