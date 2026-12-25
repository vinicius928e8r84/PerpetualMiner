'use strict';

const { letrasNoX } = require('../medidas');

const comMinuscula = texto => texto.charAt(0).toLowerCase() + texto.slice(1);
const emLista = passos => passos.map((passo, i) => `${i + 1}. ${passo.curto}`).join('\n');

const FORMATOS = {
  historia: ({ dor, solucao }) => [dor.curta, solucao.texto],
  passos: ({ dor, passos, resultado }) => [dor.curta, emLista(passos), resultado.texto],
  'antes-e-depois': ({ dor, solucao }) => [`Antes: ${comMinuscula(dor.curta)}`, `Agora: ${comMinuscula(solucao.texto)}`],
};

function fazerPost(ficha, produto) {
  const formato = FORMATOS[ficha.post];
  if (!formato) throw new Error(`formato de post desconhecido: "${ficha.post}". Use um destes: ${Object.keys(FORMATOS).join(', ')}`);
  const texto = [...formato(ficha), produto.assinatura.texto, produto.endereco].join('\n\n');
  return { texto, letras: letrasNoX(texto) };
}

module.exports = { fazerPost };
