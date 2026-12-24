'use strict';

const fs = require('fs');
const path = require('path');

const SO_DO_DONO = 0o700;
const ARQUIVO_SO_DO_DONO = 0o600;
const ACESSO_DE_OUTROS = 0o077;
const EMAIL = /[^\s@<>()"',;:]+@[^\s@<>()"',;:]+/g;

const semEmail = texto => String(texto).replace(EMAIL, '[e-mail]');

function garantirPastaPrivada(pasta) {
  fs.mkdirSync(pasta, { recursive: true, mode: SO_DO_DONO });
  if (fs.statSync(pasta).mode & ACESSO_DE_OUTROS) throw new Error(`a pasta ${pasta} pode ser lida por outros usuários da máquina; rode chmod 700 nela, ou use outra`);
}

function gravarPrivado(arquivo, conteudo) {
  const temporario = `${arquivo}.${process.pid}.tmp`;
  fs.mkdirSync(path.dirname(arquivo), { recursive: true, mode: SO_DO_DONO });
  try {
    fs.writeFileSync(temporario, conteudo, { mode: ARQUIVO_SO_DO_DONO });
    fs.renameSync(temporario, arquivo);
  } finally {
    fs.rmSync(temporario, { force: true });
  }
}

module.exports = { semEmail, garantirPastaPrivada, gravarPrivado };
