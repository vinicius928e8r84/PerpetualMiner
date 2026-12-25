'use strict';

const { LIMITES, contarPalavras, segundosDeFala } = require('../medidas');

function cenasSemTempo(ficha, produto) {
  const { dor, passos, resultado, precisa, convite } = ficha;
  return [
    { nome: 'Gancho', tela: dor.tela, letreiro: dor.gancho, fala: dor.gancho },
    { nome: 'O problema', tela: dor.telaDaFala, letreiro: '', fala: dor.fala },
    ...passos.map((passo, i) => ({ nome: `Passo ${i + 1}`, tela: passo.tela, letreiro: passo.curto, fala: passo.fala })),
    { nome: 'O resultado', tela: resultado.tela, letreiro: '', fala: resultado.fala },
    {
      nome: 'Pedido final',
      tela: `A marca e o texto “${produto.nome} na ${produto.loja}”. Embaixo, em letra menor: “Precisa de: ${precisa.curto}”.`,
      letreiro: convite,
      fala: `${convite} Procure ${produto.nome} na ${produto.loja}.`,
    },
  ];
}

function comTempo(cenas) {
  let relogio = 0;
  return cenas.map(cena => {
    const de = relogio;
    relogio += segundosDeFala(cena.fala);
    return { ...cena, de, ate: relogio };
  });
}

const segundos = valor => String(valor).replace('.', ',');

function emMarkdown(ficha, cenas) {
  const total = cenas.at(-1).ate;
  const palavras = cenas.reduce((soma, cena) => soma + contarPalavras(cena.fala), 0);
  const blocos = cenas.map(cena => [
    `## ${segundos(cena.de)} a ${segundos(cena.ate)} s · ${cena.nome}`,
    `**Na tela:** ${cena.tela}`,
    ...(cena.letreiro ? [`**Letreiro:** ${cena.letreiro}`] : []),
    `**Fala:** ${cena.fala}`,
  ].join('\n\n'));
  const cabecalho = `# Short: ${ficha.nome}\n\nVídeo em pé (9:16). ${segundos(total)} s de fala, com limite de ${LIMITES.segundosDoShort} s. ${palavras} palavras.`;
  return `${[cabecalho, ...blocos].join('\n\n')}\n`;
}

function fazerShort(ficha, produto) {
  const cenas = comTempo(cenasSemTempo(ficha, produto));
  return { cenas, segundos: cenas.at(-1).ate, texto: emMarkdown(ficha, cenas) };
}

module.exports = { fazerShort, segundos };
