'use strict';

const Module = require('module');
const path = require('path');

const CODIGO_DO_MUTANTE_QUE_NAO_COLOU = 99;
const { arquivo, de, para } = JSON.parse(process.env.PM_MUTANTE);
const alvo = path.resolve(__dirname, '..', '..', arquivo);
const compilar = Module.prototype._compile;

Module.prototype._compile = function compilarComOMutante(codigo, nome) {
  if (path.resolve(nome) !== alvo) return compilar.call(this, codigo, nome);
  const vezes = codigo.split(de).length - 1;
  if (vezes !== 1) {
    console.error(`o trecho do mutante aparece ${vezes} vez(es) em ${arquivo}, e deveria aparecer 1: ${de}`);
    process.exit(CODIGO_DO_MUTANTE_QUE_NAO_COLOU);
  }
  return compilar.call(this, codigo.replace(de, () => para), nome);
};
