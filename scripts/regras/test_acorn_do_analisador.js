'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { criarCarregador, COMO_INSTALAR } = require('./analisador/acorn');

const pastas = [];
const novaPasta = () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-acorn-'));
  pastas.push(pasta);
  return pasta;
};
const deixarOAcorn = pasta => {
  const acorn = path.join(pasta, 'node_modules', 'acorn');
  fs.mkdirSync(acorn, { recursive: true });
  fs.writeFileSync(path.join(acorn, 'index.js'), "module.exports = { parse: () => 'parseou' };\n");
};

{
  const pasta = novaPasta();
  let instalacoes = 0;
  const carregar = criarCarregador({ pasta, instalar: () => { instalacoes += 1; deixarOAcorn(pasta); } });
  assert.strictEqual(carregar().parse(), 'parseou', 'sem o acorn na pasta, o carregador o instala e o devolve');
  assert.strictEqual(carregar().parse(), 'parseou');
  assert.strictEqual(instalacoes, 1, 'com o acorn na pasta, não instala de novo');
}

{
  const pasta = novaPasta();
  deixarOAcorn(pasta);
  const carregar = criarCarregador({ pasta, instalar: () => assert.fail('o acorn já estava na pasta') });
  assert.strictEqual(carregar().parse(), 'parseou');
}

{
  const carregar = criarCarregador({ pasta: novaPasta(), instalar: () => { throw new Error('sem rede'); } });
  assert.throws(carregar, erro => erro.message.includes(COMO_INSTALAR) && erro.message.includes('sem rede'),
    'se a instalação automática falha, o erro diz o comando e a causa');
}

{
  const carregar = criarCarregador({ pasta: novaPasta(), instalar: () => {} });
  assert.throws(carregar, erro => erro.message.includes(COMO_INSTALAR), 'um npm que passa sem deixar o acorn também vira o erro com o comando');
}

for (const pasta of pastas) fs.rmSync(pasta, { recursive: true, force: true });
console.log('acorn do analisador: 4 provas ok');
