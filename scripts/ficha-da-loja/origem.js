'use strict';

const { execFileSync } = require('child_process');

const PRAZO_DO_GIT_EM_MS = 60000;
const MAIN = 'origin/main';

const git = (raiz, ...args) => execFileSync('git', ['-C', raiz, ...args], { encoding: 'utf8', stdio: 'pipe', timeout: PRAZO_DO_GIT_EM_MS, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });

function conferirComAMain(raiz, arquivos) {
  try {
    git(raiz, 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main');
  } catch (erro) {
    throw new Error(`não consegui buscar a main para conferir a ficha deste clone; não abri o painel (${erro.message.trim()})`);
  }
  const diferentes = git(raiz, 'diff', '--name-only', '--no-ext-diff', MAIN, '--', ...arquivos).split('\n').filter(Boolean);
  if (diferentes.length) throw new Error(`a ficha deste clone não é a de ${MAIN} (difere em: ${diferentes.join(', ')}); não abri o painel. Desfaça a edição local ou atualize o clone, na branch main, com git pull --ff-only`);
}

module.exports = { conferirComAMain };
