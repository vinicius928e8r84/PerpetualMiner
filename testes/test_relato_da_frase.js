'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem, RelatoDaFrase } = carregarORelato(['idioma', 'contexto', 'filtro-das-frases', 'relato-da-frase']);

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42, 123);
const AMBIENTE = { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1366, altura: 768 }, agente: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36' };
const ORIGEM = { tela: 'painel/frases', por: 'frase-da-lista' };
const montar = extra => RelatoMontagem.montar({ instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', origem: ORIGEM, ambiente: AMBIENTE, agora: AGORA, ...extra });

const OUTRA_DO_HISTORICO = 'Eu nunca vou esquecer aquela noite em Lisboa';
const FRASE = {
  id: 7,
  texto: 'You should take it for granted.',
  keywords: ['take@4', 'it@6', 'for@8', 'granted@10', '|', 'should@2'],
  autoKeyword: false,
  status: 'exported',
  data: '02/12/2026',
  contexto: { fonte: 'netflix', titulo: 'A Série da Ana', detalhe: 'S01E02 · O episódio' },
};

const daFrase = RelatoDaFrase.montar(FRASE);
assert.deepStrictEqual(daFrase, {
  publico: { fonte: 'netflix', idioma: 'en', palavra: 'termo', estado: 'enviada', termos: 2 },
  privado: { texto: FRASE.texto, palavras: ['take it for granted', 'should'], contexto: FRASE.contexto },
}, 'a Frase da lista se divide em parte pública (só valores de lista e uma contagem) e parte privada');

const corpo = montar({ fontes: { armazenamento: { frases: [FRASE, { id: 8, texto: OUTRA_DO_HISTORICO }] } }, frase: daFrase });
assert.strictEqual(corpo.publico.por, 'frase-da-lista', 'o relato diz que veio da lista de Frases');
assert.strictEqual(corpo.publico.tela, 'painel/frases');
assert.deepStrictEqual(corpo.publico.frase, { fonte: 'netflix', idioma: 'en', palavra: 'termo', estado: 'enviada', termos: 2 });
assert.deepStrictEqual(corpo.privado.frase, { texto: FRASE.texto, palavras: ['take it for granted', 'should'], contexto: FRASE.contexto });

const publico = JSON.stringify(corpo.publico);
for (const pessoal of [FRASE.texto, 'granted', 'A Série da Ana', 'S01E02', 'O episódio']) assert(!publico.includes(pessoal), `${pessoal} saiu na parte pública`);
assert(!JSON.stringify(corpo).includes(OUTRA_DO_HISTORICO), 'nenhuma outra Frase do Histórico vai no relato');

const russa = RelatoDaFrase.montar({ texto: 'Я тебя люблю', keywords: ['люблю@4'], autoKeyword: true, contexto: { fonte: 'livro', titulo: 'Um livro' } });
assert.deepStrictEqual(russa.publico, { fonte: 'livro', idioma: 'ru', palavra: 'auto', estado: 'pendente', termos: 1 });
assert.deepStrictEqual(montar({ frase: russa }).publico.frase, { fonte: null, idioma: 'ru', palavra: 'auto', estado: 'pendente', termos: 1 },
  'uma Fonte fora da lista que o Worker conhece vai como desconhecida, para o relato não ser recusado');

const semPalavra = RelatoDaFrase.montar({ texto: 'Just a line.', streaming: 'amazon' });
assert.deepStrictEqual(semPalavra.publico, { fonte: 'primevideo', idioma: 'en', palavra: null, estado: 'pendente', termos: 0 }, 'sem Termo, a Palavra fica sem tipo e o nome antigo da Fonte vira o atual');
assert.deepStrictEqual(montar({ frase: semPalavra }).privado.frase, { texto: 'Just a line.', palavras: [], contexto: {} });

const hostil = montar({ frase: { publico: { fonte: 'https://exemplo.com', idioma: 'ana@example.com', palavra: 'qualquer', estado: 'apagada', termos: 1e9 }, privado: { texto: 'z'.repeat(2000), palavras: Array.from({ length: 30 }, () => 'w'), contexto: { titulo: 't'.repeat(900), email: 'ana@example.com' } } } });
assert.deepStrictEqual(hostil.publico.frase, { fonte: null, idioma: null, palavra: null, estado: null, termos: 99999 }, 'a parte pública só aceita valores de lista');
assert.strictEqual([...hostil.privado.frase.texto].length, 1000);
assert.strictEqual(hostil.privado.frase.palavras.length, 20);
assert(!JSON.stringify(hostil).includes('ana@example.com'), 'só os campos conhecidos da Frase são copiados');

assert.strictEqual('frase' in montar({}).publico, false, 'sem Frase, o relato não traz o campo');
assert.strictEqual('frase' in montar({}).privado, false);

console.log('ok: o relato de uma Frase da lista leva a Frase só na parte privada, e na pública só valores de lista');

const francesa = RelatoDaFrase.montar({ texto: 'Je ne sais pas.', idioma: 'Francês' });
const corpoFrances = montar({ frase: francesa });
assert.strictEqual(corpoFrances.publico.frase.idioma, 'fr', 'o relato leva o Idioma novo da Frase');

Promise.all([import('../relato/worker/src/validar.mjs'), import('../relato/worker/src/esquema.mjs')]).then(([{ validar }, { ESQUEMA_PUBLICO }]) => {
  const publico = { frase: corpoFrances.publico.frase, video: { idiomaDaCaptura: 'ja' } };
  assert.deepStrictEqual(validar(publico, ESQUEMA_PUBLICO), publico, 'o servidor de relatos aceita os Idiomas novos');
});
