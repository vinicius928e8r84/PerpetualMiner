'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');

const RAIZ = path.join(__dirname, '..');
const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');

const catalogo = carregarCatalogo();
const idsAntigos = Object.keys(catalogo);
require('../lib/voz/catalogo-comeco-anki.js');
require('../lib/voz/texto.js');
require('../painel/painel-comeco-anki-estado.js');

const { textoDaVoz, ComecoDoAnkiEstado: Estado } = globalThis.PerpetualMiner;

const novos = Object.keys(catalogo).filter(id => !idsAntigos.includes(id));
assert.deepStrictEqual(novos, ['CAN-01', 'CAN-02'], 'o catálogo novo só acrescenta IDs, sem pisar em um que já existe');
for (const id of novos) assert(!idsAntigos.includes(id));
const textosNovos = JSON.stringify(novos.map(id => catalogo[id]));
assert.doesNotMatch(textosNovos, /com o Anki fechado/i);
assert.doesNotMatch(textosNovos, /já está no Anki/i);

const BASE = { situacao: 'desligada', pareamento: null, jaConectou: false, ligou: false, passo: 'baixar', semResposta: false, sistema: 'outro' };
const tela = mudancas => Estado.telaDe({ ...BASE, ...mudancas });
const falada = id => (id === null ? null : textoDaVoz(id));
const resumo = mudancas => {
  const { momento, frase, apoio, botoes, arquivo, peca } = tela(mudancas);
  return { momento, frase: falada(frase), apoio: falada(apoio), botoes, arquivo, peca };
};
const semNada = { apoio: null, botoes: [], arquivo: null, peca: false };

assert.strictEqual(tela({ situacao: 'conectando' }), null, 'sem resposta da Conexão a tela não decide nada');

assert.deepStrictEqual(resumo({}), { ...semNada, momento: 'baixar', frase: 'O Anki mostra cada cartão na hora certa. É grátis no computador.', botoes: ['baixarOAnki', 'jaTenho'] });
assert.deepStrictEqual(resumo({ passo: 'abrir', sistema: 'mac' }), { ...semNada, momento: 'abrir', frase: 'Arraste o Anki para Aplicativos e abra.', botoes: ['jaAbri'] });
assert.strictEqual(resumo({ passo: 'abrir', sistema: 'windows' }).frase, 'Abra o instalador e siga o que ele pedir.');
assert.strictEqual(resumo({ passo: 'abrir', sistema: 'outro' }).frase, 'Depois de instalar, abra o Anki.');
assert.deepStrictEqual(resumo({ passo: 'arquivo' }), { ...semNada, momento: 'arquivo', frase: 'Agora, o arquivo que liga o Anki.', arquivo: 'completo' });
assert.deepStrictEqual(resumo({ passo: 'reabrir' }), { ...semNada, momento: 'reabrir', frase: 'Feche o Anki e abra de novo. Eu percebo sozinho.' });
assert.deepStrictEqual(resumo({ passo: 'reabrir', semResposta: true }), {
  ...semNada, momento: 'reabrir', frase: 'Ainda não achei o Anki. Ele está aberto?', apoio: 'Feche o Anki e abra de novo. Eu percebo sozinho.', arquivo: 'codigo',
});

const ligada = pareamento => ({ situacao: 'ligada', pareamento });
assert.deepStrictEqual(resumo(ligada('a_parear')), { ...semNada, momento: 'conectar', frase: 'Achei o seu Anki. Falta conectar.', peca: true });
assert.deepStrictEqual(resumo(ligada('pareada')), { ...semNada, momento: 'pronto', frase: 'Conectado.', apoio: 'Deixe o Anki aberto para receber cartões.' });
assert.deepStrictEqual(resumo(ligada('nao_confirmada')), {
  ...semNada, momento: 'outroPrograma', frase: 'Algo no computador não se confirmou como o seu Anki. Nada foi enviado.', botoes: ['tentar'],
});
assert.deepStrictEqual(resumo(ligada('antiga')), { ...semNada, momento: 'antiga', frase: 'Atualize a Conexão com o Anki.', arquivo: 'link' });
assert.strictEqual(resumo({ ...ligada('antiga'), passo: 'reabrir' }).apoio, 'Feche o Anki e abra de novo. Eu percebo sozinho.');

for (const passo of ['baixar', 'abrir', 'arquivo', 'reabrir']) {
  assert.strictEqual(tela({ ...ligada('a_parear'), passo }).momento, 'conectar', `a Conexão respondendo pula o passo ${passo}`);
  assert.strictEqual(tela({ ...ligada('pareada'), passo }).momento, 'pronto');
}
for (const jaEsteve of [{ ligou: true }, { jaConectou: true }]) {
  assert.strictEqual(tela(jaEsteve).momento, 'reabrir', 'quem já teve a Conexão e a perdeu não volta a baixar o Anki');
}

assert.strictEqual(Estado.depoisDe('baixar', 'baixarOAnki'), 'abrir');
assert.strictEqual(Estado.depoisDe('baixar', 'jaTenho'), 'arquivo');
assert.strictEqual(Estado.depoisDe('abrir', 'jaAbri'), 'arquivo');
assert.strictEqual(Estado.depoisDe('arquivo', 'baixouOArquivo'), 'reabrir');
assert.strictEqual(Estado.depoisDe('reabrir', 'baixouOArquivo'), 'reabrir');
assert.strictEqual(Estado.depoisDe('arquivo', 'tentar'), 'arquivo');

assert.strictEqual(Estado.sistemaDe('macOS'), 'mac');
assert.strictEqual(Estado.sistemaDe('Windows'), 'windows');
assert.strictEqual(Estado.sistemaDe('Linux'), 'outro');

const falha = (motivo, dados) => {
  const { texto, valores, botao, substituiAPeca, pausaMs } = Estado.falhaDe(motivo, dados);
  return { texto: textoDaVoz(texto, valores), botao: falada(botao), substituiAPeca, pausaMs };
};
const comAPeca = { botao: null, substituiAPeca: false, pausaMs: 0 };
assert.deepStrictEqual(falha('codigo-errado', { restam: 4 }), { ...comAPeca, texto: 'Código errado. Restam 4 tentativas' });
assert.deepStrictEqual(falha('codigo-errado', { restam: 1 }), { ...comAPeca, texto: 'Código errado. Resta 1 tentativa' });
assert.deepStrictEqual(falha('codigo-vencido'), { ...comAPeca, texto: 'O código venceu. Peça outro' });
assert.deepStrictEqual(falha('sem-confirmacao'), { ...comAPeca, texto: 'Algo na porta do Anki não se confirmou. Nada foi enviado' });
assert.deepStrictEqual(falha('recusado'), { texto: 'Tudo bem. Nada mudou.', botao: 'Conectar', substituiAPeca: true, pausaMs: 0 });
assert.deepStrictEqual(falha('pedido-vencido'), { texto: 'O pedido venceu.', botao: 'Conectar de novo', substituiAPeca: true, pausaMs: 0 });
assert.deepStrictEqual(falha('pausa'), { texto: 'Por segurança, espere 15 minutos para tentar de novo.', botao: null, substituiAPeca: true, pausaMs: 15 * 60 * 1000 });
assert.deepStrictEqual(falha('um motivo que ninguém conhece'), falha('sem-confirmacao'));

const intocado = new Proxy({}, { get: (_, nome) => { throw new Error(`carregar o arquivo tocou em ${String(nome)}`); } });
for (const arquivo of ['painel/painel-comeco-anki.js', 'painel/painel-comeco-anki-codigo.js']) {
  const raiz = {};
  vm.runInNewContext(ler(arquivo), { PerpetualMiner: raiz, document: intocado, chrome: intocado, navigator: intocado });
  assert.strictEqual(Object.keys(raiz).length, 1, `${arquivo} publica uma coisa só`);
}

console.log('ok: a conversa do Anki (momentos, textos, falhas da peça e carga sem efeito)');
