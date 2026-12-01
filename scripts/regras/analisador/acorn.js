'use strict';

const path = require('path');
const { execFileSync } = require('child_process');

const COMO_INSTALAR = 'npm ci --prefix scripts/regras/analisador';

function instalarComONpm(pasta) {
  execFileSync('npm', ['ci', '--prefix', pasta], { stdio: 'ignore', shell: process.platform === 'win32' });
}

function criarCarregador({ pasta = __dirname, instalar = instalarComONpm } = {}) {
  const caminho = path.join(pasta, 'node_modules', 'acorn');
  return function carregarAcorn() {
    try {
      return require(caminho);
    } catch {
      try {
        instalar(pasta);
        return require(caminho);
      } catch (erro) {
        throw new Error(`o acorn do analisador não está instalado e o \`${COMO_INSTALAR}\` automático falhou (${erro.message}); rode-o à mão`);
      }
    }
  };
}

module.exports = { carregarAcorn: criarCarregador(), criarCarregador, COMO_INSTALAR };
