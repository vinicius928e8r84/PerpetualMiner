'use strict';

const assert = require('assert');

const { prepararAPagina, noComId, esperar } = require('./painel_de_mentira.js');

const { documento, raiz } = prepararAPagina();
const definidos = [];

noComId(documento, 'anki-custos').append(noComId(documento, 'anki-custos-corpo'));
raiz.ConexaoAnki = { SITUACAO: { LIGADA: 'ligada' }, situacao: () => 'ligada' };
raiz.PedidoAoAnki = { tetoDoMes: () => ({}), definirOTeto: limitUsd => ({ limitUsd }) };
raiz.ConversaComOAnki = {
  pedir: async ({ limitUsd }) => {
    if (limitUsd !== undefined) definidos.push(limitUsd);
    return { ok: true, dados: { limitUsd: limitUsd ?? 10, spentUsd: 1 } };
  },
};
require('../painel/painel-teto.js');

const RECUSADO = 'recusado';

const LEITURAS = [
  ['1,500', 1500, 'milhar à inglesa'],
  ['1.500', 1500, 'milhar à brasileira'],
  ['1.500,00', 1500],
  ['1,500.00', 1500],
  ['1.250,5', 1250.5],
  ['1,250.5', 1250.5],
  ['12.500', 12500],
  ['999,999', 999999],
  ['1.000.000,00', 1000000],
  ['1,000,000.00', 1000000],
  ['1,5', 1.5],
  ['1.5', 1.5],
  ['12,50', 12.5],
  ['12.50', 12.5],
  ['0,500', 0.5, 'nenhum milhar começa com zero'],
  ['0.500', 0.5, 'nenhum milhar começa com zero'],
  ['1500', 1500],
  ['1500,00', 1500],
  [' 1.500 ', 1500],
  ['1.25,50', RECUSADO],
  ['1,500,00', RECUSADO],
  ['1.500.00', RECUSADO],
  ['1500.000,00', RECUSADO],
  ['1,500.000,00', RECUSADO],
  ['1.500,', RECUSADO],
  ['1 500', RECUSADO],
  ['1e3', RECUSADO],
  ['-5', RECUSADO],
  ['0', RECUSADO],
  ['dez', RECUSADO],
  ['', RECUSADO],
];

async function salvar(digitado) {
  definidos.length = 0;
  const card = documento.getElementById('anki-custos-teto');
  const campo = documento.getElementById('anki-teto-campo');
  campo.value = digitado;
  card.querySelector('button').disparar('click');
  await esperar();
  const recusou = card.querySelector('[role="status"]').textContent === raiz.textoDaVoz('BRG-41.invalido');
  return { lido: definidos[0] ?? (recusou ? RECUSADO : 'nada'), campo: campo.value };
}

(async () => {
  await raiz.TetoDoMes.atualizar();
  const errados = [];
  for (const [digitado, esperado, porque = ''] of LEITURAS) {
    const { lido } = await salvar(digitado);
    if (lido !== esperado) errados.push(`"${digitado}" virou ${lido}, e devia ser ${esperado} ${porque}`.trim());
  }
  assert.deepStrictEqual(errados, []);

  const { campo } = await salvar('1.500,50');
  assert.strictEqual(campo, '1500,5');
  assert.strictEqual((await salvar(campo)).lido, 1500.5, 'salvar de novo o que o campo mostra guarda o mesmo teto');
  console.log('painel teto tests passed');
})().catch(erro => { console.error(erro); process.exit(1); });
