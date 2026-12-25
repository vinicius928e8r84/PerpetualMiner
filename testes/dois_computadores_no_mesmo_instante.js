'use strict';

const { mock } = require('node:test');
const { cenario, sincronizacaoSobre } = require('./apoio-do-historico.js');
const { criarMundo, textos, INICIO } = require('./computador_de_relogio_errado.js');

const CONTA = 'u1';
const VOLTAS = 60;

async function assentar() {
  for (let volta = 0; volta < VOLTAS; volta++) await new Promise(resolve => setImmediate(resolve));
}

function criarComputador(nuvem, frases) {
  const { sw, dados, area, historico } = cenario(frases);
  sw.nuvemDaConta = async () => nuvem;
  const sincronizacao = () => sincronizacaoSobre(area, nuvem);
  return {
    dados,
    historico,
    sincronizacao,
    minerar: (texto, opcoes) => sw.minerar({ texto, origem: 'netflix', idioma: 'Inglês' }, opcoes),
    async naTela() {
      const { frases: carregadas, concluida } = await sincronizacao().carregar();
      await concluida;
      return carregadas;
    },
  };
}

async function noMesmoInstante(fazer) {
  mock.method(Date, 'now', () => INICIO);
  try {
    const feito = await fazer();
    await assentar();
    return feito;
  } finally { mock.restoreAll(); }
}

function doisComputadores({ deA = [], deB = [] } = {}) {
  const { nuvem, naNuvem } = criarMundo();
  const [A, B] = [criarComputador(nuvem, deA), criarComputador(nuvem, deB)];
  const nasTelas = async () => [textos(await A.naTela()), textos(await B.naTela())];
  return { A, B, nuvem, naNuvem, nasTelas };
}

module.exports = { doisComputadores, noMesmoInstante, assentar, CONTA, INICIO };
