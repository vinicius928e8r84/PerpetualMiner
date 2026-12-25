'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const { DocumentoFalso, GLOBAIS_DO_DOM } = require('./dom-falso');
const { fraseDoPainel, cenario, deixarCorrer } = require('./apoio-do-historico');
const { montar, frases, adiante } = require('./remessa_em_memoria.js');
require('../lib/trigramas-dos-idiomas.js');

const { candidatosDoIdioma, PerguntaDoIdioma, IDIOMAS } = globalThis.PerpetualMiner;
const incerta = { ...fraseDoPainel, texto: 'Nada de nada.', idiomaIncerto: true, keywords: ['nada@0'], autoKeyword: true };

test('os dois Idiomas mais prováveis, só entre os 10, e nenhum quando a escrita não é de nenhum deles', () => {
  assert.deepStrictEqual([...candidatosDoIdioma('Nada de nada.')].sort(), [IDIOMAS.ESPANHOL, IDIOMAS.PORTUGUES].sort());
  assert.deepStrictEqual(candidatosDoIdioma('大丈夫'), [IDIOMAS.CHINES, IDIOMAS.JAPONES]);
  assert.deepStrictEqual(candidatosDoIdioma('Так.'), [IDIOMAS.RUSSO]);
  assert.deepStrictEqual(candidatosDoIdioma('שלום'), []);
  assert.deepStrictEqual(candidatosDoIdioma('42!'), []);
});

function componente() {
  const documento = new DocumentoFalso();
  const contexto = vm.createContext({ ...GLOBAIS_DO_DOM, document: documento });
  contexto.globalThis = contexto;
  const rodar = arquivo => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', arquivo), 'utf8'), contexto, { filename: arquivo });
  rodar('veio/componentes.js');
  Object.assign(contexto.PerpetualMiner, { IDIOMAS, textoDaVoz: (id, valores) => [id, valores?.idioma].filter(Boolean).join(' ') });
  rodar('veio/pergunta-do-idioma.js');
  return contexto.PerpetualMiner.PerguntaNaTela;
}

test('"Outro" abre os 10, o toque grava o escolhido e a falha deixa a pergunta na tela', async () => {
  const escolhidos = [];
  let grava = false;
  const no = componente().montar({ candidatos: [IDIOMAS.ESPANHOL], confirmacao: 'MIN-13.guardada', aoEscolher: async i => (escolhidos.push(i), grava) });
  const botoes = seletor => [...no.querySelectorAll(seletor)];
  botoes('button').at(-1).disparar('click');
  assert.strictEqual(botoes('.pm-idioma').length, 10);
  botoes('.pm-idioma').find(b => b.textContent === IDIOMAS.FRANCES).disparar('click');
  await deixarCorrer();
  assert.ok(no.textContent.includes('MIN-13.pergunta') && no.textContent.includes('MIN-03.dica'));
  grava = true;
  botoes('.pm-idioma').find(b => b.textContent === IDIOMAS.FRANCES).disparar('click');
  await deixarCorrer();
  assert.deepStrictEqual(escolhidos, [IDIOMAS.FRANCES, IDIOMAS.FRANCES]);
  assert.ok(no.textContent.includes(`MIN-13.guardada ${IDIOMAS.FRANCES}`));
  assert.strictEqual(botoes('.pm-idioma').length, 0);
});

const responder = (sw, pedido) => new Promise(pronto => sw.definirIdiomaDaFrase(pedido, {}, pronto));

test('a resposta grava o Idioma na Frase, tira a dúvida e a Palavra automática escolhida como se fosse de outro Idioma', async () => {
  const { dados, sw } = cenario([incerta]);
  assert.strictEqual((await responder(sw, { id: 1, idioma: IDIOMAS.ESPANHOL })).ok, true);
  assert.deepStrictEqual(dados.frases[0], { ...incerta, idioma: IDIOMAS.ESPANHOL, idiomaIncerto: false, keywords: [], autoKeyword: false });
});

test('confirmar o mesmo Idioma mantém a Palavra, e Idioma desconhecido ou Frase apagada não gravam nada', async () => {
  const { dados, sw } = cenario([incerta]);
  await responder(sw, { id: 1, idioma: IDIOMAS.INGLES });
  assert.deepStrictEqual(dados.frases[0].keywords, ['nada@0']);
  assert.strictEqual((await responder(sw, { id: 1, idioma: 'Klingon' })).ok, false);
  assert.strictEqual((await responder(sw, { id: 9, idioma: IDIOMAS.INGLES })).ok, false);
  assert.strictEqual(dados.frases[0].idioma, IDIOMAS.INGLES);
});

test('a Frase sem resposta fica fora do Envio só com a pergunta ligada', async () => {
  const [primeira, , terceira] = frases(1, 2, 3);
  const enviadas = async () => {
    const mundo = await montar();
    await mundo.remessa.enviar([{ ...primeira, idiomaIncerto: true }, terceira]);
    await adiante();
    return mundo.anki.corposDe('/jobs')[0].entries.map(e => e.phraseId);
  };
  assert.strictEqual(PerguntaDoIdioma.ligada, false);
  assert.deepStrictEqual(await enviadas(), [1, 3]);
  PerguntaDoIdioma.ligada = true;
  try {
    assert.deepStrictEqual(await enviadas(), [3]);
  } finally {
    PerguntaDoIdioma.ligada = false;
  }
});
