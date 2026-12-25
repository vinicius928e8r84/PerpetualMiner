'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const TEXTO = 'I barely made it, and then barely left.';

const CASOS = [
  { nome: 'a primeira Palavra de uma frase sem Palavra', antes: undefined, clica: ['barely', 2], depois: ['barely@2'] },
  { nome: 'uma segunda Palavra entra no mesmo grupo', antes: ['barely@2'], clica: ['made', 4], depois: ['barely@2', 'made@4'] },
  { nome: 'o grupo sai na ordem do texto, e não na ordem do clique', antes: ['made@4', 'barely@2'], clica: ['left', 15], depois: ['barely@2', 'made@4', 'left@15'] },
  { nome: 'clicar de novo numa Palavra do grupo a desmarca', antes: ['barely@2', 'made@4'], clica: ['barely', 2], depois: ['made@4'] },
  { nome: 'desmarcar a única Palavra tira a Palavra da frase', antes: ['barely@2'], clica: ['barely', 2], depois: undefined },
  { nome: 'depois de um separador, a Palavra abre o grupo novo', antes: ['barely@2', '|'], clica: ['made', 4], depois: ['barely@2', '|', 'made@4'] },
  { nome: 'desmarcar a única Palavra do último grupo leva o separador junto', antes: ['barely@2', '|', 'made@4'], clica: ['made', 4], depois: ['barely@2'] },
  { nome: 'só o último grupo muda, e os de trás ficam como estão', antes: ['barely@2', '|', 'made@4'], clica: ['left', 15], depois: ['barely@2', '|', 'made@4', 'left@15'] },
  { nome: 'a mesma palavra em outra posição do último grupo tira só essa', antes: ['barely@2', '|', 'barely@13'], clica: ['barely', 13], depois: ['barely@2'] },
  { nome: 'uma Palavra de um grupo anterior entra no último grupo como outra Palavra', antes: ['barely@2', '|', 'made@4'], clica: ['barely', 2], depois: ['barely@2', '|', 'barely@2', 'made@4'] },
  { nome: 'um separador sozinho some quando o grupo seguinte fica vazio', antes: ['|', 'made@4'], clica: ['made', 4], depois: undefined },
  { nome: 'sem a palavra limpa, nada muda', antes: ['barely@2'], clica: [null, 2], depois: ['barely@2'] },
];

function oCartaoDeMentira(frases) {
  const contexto = vm.createContext({
    console,
    document: { querySelector: () => null },
    PerpetualMiner: {
      textoDaVoz: id => id,
      ehRussa: () => false,
      detectarIdioma: () => 'Inglês',
      Veio: {},
    },
  });
  contexto.globalThis = contexto;
  for (const arquivo of ['lib/idioma.js', 'lib/trigramas-dos-idiomas.js', 'lib/contexto.js', 'lib/filtro-das-frases.js', 'lib/mineracao.js', 'painel/painel-frases-lista.js']) {
    vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto);
  }
  const raiz = contexto.PerpetualMiner;
  vm.runInContext(fs.readFileSync('painel/painel-frases-cartao.js', 'utf8'), contexto);
  const historico = { editar: () => Promise.resolve() };
  const lista = raiz.ListaDeFrases.criar({ historico, filtrar: raiz.FiltroDasFrases.filtrarFrases });
  lista.carregou(frases);
  raiz.FrasesCartao.iniciar({ lista, salvarNaNuvem() {} });
  return { cartao: raiz.FrasesCartao, lista };
}

function aPalavraMarcada({ antes, clica: [palavra, posicao] }) {
  const { cartao, lista } = oCartaoDeMentira([{ id: 1, texto: TEXTO, ...(antes ? { keywords: [...antes] } : {}) }]);
  cartao.escolherPalavra({ dataset: { id: '1', idx: String(posicao), word: palavra ?? undefined } });
  const marcadas = lista.palavras(1);
  return marcadas.length ? [...marcadas] : undefined;
}

for (const caso of CASOS) {
  assert.deepStrictEqual(aPalavraMarcada(caso), caso.depois, caso.nome);
}

const { cartao, lista } = oCartaoDeMentira([{ id: 1, texto: 'Je ne sais pas.', idioma: 'Francês' }]);
cartao.editarTextoFrase(1);
cartao.aoDigitarNaEdicao({ target: { matches: () => true, value: 'Je ne sais plus.' } });
cartao.terminarEdicaoDeTexto(true);
assert.deepStrictEqual([lista.frase(1).texto, lista.frase(1).idioma], ['Je ne sais plus.', 'Francês'], 'corrigir o texto no Painel não faz a Frase francesa virar Inglês');

console.log(`marcar palavra: ${CASOS.length} casos ok`);
