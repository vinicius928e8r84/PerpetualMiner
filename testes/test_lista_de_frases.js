'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');

const igual = (visto, esperado) => assert.deepStrictEqual(JSON.parse(JSON.stringify(visto)), esperado);

function abrir(frases, { historico = {} } = {}) {
  const contexto = vm.createContext({ console });
  contexto.globalThis = contexto;
  contexto.PerpetualMiner = {};
  for (const arquivo of ['lib/idioma.js', 'lib/contexto.js', 'lib/filtro-das-frases.js', 'painel/painel-frases-lista.js']) {
    vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto);
  }
  const { ListaDeFrases, FiltroDasFrases } = contexto.PerpetualMiner;
  const chamadas = [];
  const gravador = nome => (...args) => { chamadas.push([nome, JSON.parse(JSON.stringify(args))]); return Promise.resolve(); };
  const lista = ListaDeFrases.criar({
    historico: { apagar: gravador('apagar'), editar: gravador('editar'), editarVarias: gravador('editarVarias'), marcarEnviadas: gravador('marcarEnviadas'), ...historico },
    filtrar: FiltroDasFrases.filtrarFrases,
    porPagina: 2,
  });
  const avisos = [];
  lista.assinar((tipo, detalhe) => avisos.push(tipo === 'selecao' ? [tipo, [...detalhe]] : tipo));
  lista.carregou(frases.map(frase => ({ ...frase })));
  avisos.length = 0;
  return { lista, chamadas, avisos };
}

const FRASES = [1, 2, 3, 4, 5].map(id => ({ id, texto: `frase ${id}`, contexto: { fonte: id % 2 ? 'youtube' : 'web' } }));
const ids = lista => lista.frases().map(f => f.id);

test('carregar avisa uma vez, mostra a página mais nova primeiro e guarda as Palavras da frase', () => {
  const { lista, avisos } = abrir([]);
  lista.carregou([{ id: 1, texto: 'a b', keywords: ['b@1'] }, { id: 2, texto: 'c' }]);
  igual(avisos, ['carregou']);
  igual(lista.visiveis().map(f => f.id), [2, 1]);
  igual(lista.palavras(1), ['b@1']);
  igual(lista.palavras(2), []);
});

test('apagar tira a frase, a Palavra e a marca da seleção, grava no Histórico e só então manda redesenhar', async () => {
  const { lista, chamadas, avisos } = abrir(FRASES.map(f => (f.id === 3 ? { ...f, keywords: ['x@0'] } : f)));
  lista.marcar(3, true);
  lista.marcar(4, true);
  avisos.length = 0;
  const pronta = lista.apagar([3]);
  igual(ids(lista), [1, 2, 4, 5]);
  igual(lista.palavras(3), []);
  assert.strictEqual(lista.selecionada(3), false);
  assert.strictEqual(lista.selecionada(4), true);
  igual(avisos, ['apagando']);
  igual(lista.visiveis().map(f => f.id), [5, 4, 3, 2, 1]);
  await pronta;
  igual(chamadas, [['apagar', [[3]]]]);
  igual(avisos, ['apagando', 'apagou']);
  igual(lista.visiveis().map(f => f.id), [5, 4, 2, 1]);
});

test('apagar tudo esvazia a seleção, volta à primeira página e avisa a seleção ao esvaziar', async () => {
  const { lista, avisos } = abrir(FRASES);
  lista.irPara(2);
  lista.marcar(1, true);
  avisos.length = 0;
  const pronta = lista.apagarTudo([1, 2, 3, 4, 5]);
  assert.strictEqual(lista.quantasSelecionadas(), 0);
  igual(avisos, [['selecao', []]]);
  await pronta;
  igual(ids(lista), []);
  assert.strictEqual(lista.pagina(), 1);
  igual(avisos.at(-1), 'apagou');
});

test('selecionar a página marca só as frases dela e, marcada inteira, desmarca', () => {
  const { lista, avisos } = abrir(FRASES);
  igual(lista.idsDaPagina(), [5, 4]);
  lista.alternarPagina();
  igual(lista.idsSelecionados().sort(), [4, 5]);
  igual(avisos, [['selecao', [5, 4]]]);
  lista.alternarPagina();
  assert.strictEqual(lista.quantasSelecionadas(), 0);
});

test('selecionar todas pega as frases de todas as páginas e desmarcar todas devolve os ids que estavam marcados', () => {
  const { lista, avisos } = abrir(FRASES);
  lista.selecionarTodas();
  assert.strictEqual(lista.quantasSelecionadas(), 5);
  igual(avisos.at(-1), ['selecao', [5, 4]]);
  lista.desmarcarTodas();
  igual(avisos.at(-1)[1].sort(), [1, 2, 3, 4, 5]);
  assert.strictEqual(lista.quantasSelecionadas(), 0);
});

test('mudar um filtro limpa a seleção e volta à primeira página; mudar a ordem guarda a seleção', () => {
  const { lista } = abrir(FRASES);
  lista.irPara(2);
  lista.marcar(1, true);
  lista.mudarCriterio({ ordem: 'antigas' }, { limpaSelecao: false });
  assert.strictEqual(lista.selecionada(1), true);
  assert.strictEqual(lista.pagina(), 1);
  igual(lista.visiveis().map(f => f.id), [1, 2, 3, 4, 5]);
  lista.mudarCriterio({ fonte: 'web' });
  assert.strictEqual(lista.quantasSelecionadas(), 0);
  igual(lista.visiveis().map(f => f.id), [2, 4]);
});

test('a página nunca passa da última e o critério que sai é uma cópia', () => {
  const { lista } = abrir(FRASES);
  lista.irPara(99);
  assert.strictEqual(lista.pagina(), 3);
  lista.irPara(-4);
  assert.strictEqual(lista.pagina(), 1);
  lista.criterio().busca = 'x';
  assert.strictEqual(lista.criterio().busca, '');
});

test('uma fonte que sumiu volta a Todas ao carregar de novo', () => {
  const { lista } = abrir(FRASES);
  lista.mudarCriterio({ fonte: 'web' });
  lista.carregou(FRASES.filter(f => f.contexto.fonte === 'youtube'));
  assert.strictEqual(lista.criterio().fonte, 'all');
  igual(lista.visiveis().map(f => f.id), [5, 3, 1]);
});

test('marcar como enviada só toca nas que ainda não foram, grava e devolve só essas', async () => {
  const { lista, chamadas, avisos } = abrir(FRASES.map(f => (f.id === 1 ? { ...f, status: 'exported' } : f)));
  const marcadas = await lista.marcarEnviadas([1, 2, 99]);
  igual(marcadas.map(f => f.id), [2]);
  assert.strictEqual(lista.frase(2).status, 'exported');
  igual(chamadas, [['marcarEnviadas', [[2]]]]);
  igual(avisos, ['mudou']);
  igual(await lista.marcarEnviadas([1]), []);
  assert.strictEqual(chamadas.length, 1);
});

test('as Palavras: definir grava no Histórico sem Palavra automática, esvaziar tira, e avisa o cartão', () => {
  const { lista, chamadas, avisos } = abrir(FRASES);
  const frase = lista.definirPalavras(2, ['frase@0']);
  igual(lista.palavras(2), ['frase@0']);
  igual(frase.keywords, ['frase@0']);
  assert.strictEqual(frase.autoKeyword, false);
  igual(chamadas, [['editar', [2, { keywords: ['frase@0'], autoKeyword: false }]]]);
  igual(avisos, ['palavras']);
  lista.definirPalavras(2, null);
  igual(lista.palavras(2), []);
  assert.strictEqual(lista.definirPalavras(99, ['x@0']), null);
});

test('mudar o texto grava texto, idioma e Palavras e redesenha', () => {
  const { lista, chamadas, avisos } = abrir(FRASES);
  const frase = lista.mudarTexto(2, 'novo texto', 'Inglês', ['novo@0']);
  assert.strictEqual(lista.frase(2).texto, 'novo texto');
  igual(lista.palavras(2), ['novo@0']);
  igual(chamadas, [['editar', [2, { texto: 'novo texto', idioma: 'Inglês', keywords: ['novo@0'] }]]]);
  igual(avisos, ['mudou']);
  assert.strictEqual(frase.id, 2);
});

test('o contexto de uma frase troca tudo; o de várias só troca o que veio preenchido', async () => {
  const { lista, chamadas, avisos } = abrir(FRASES.map(f => ({ ...f, contexto: { fonte: 'web', titulo: 'T', detalhe: 'D' } })));
  const uma = lista.mudarContextoDeUma(1, { fonte: '', titulo: 'Novo', detalhe: '' });
  igual(lista.frase(1).contexto, { fonte: 'web', titulo: 'Novo', detalhe: '' });
  await uma.pronta;
  igual(avisos, ['contexto']);
  const varias = lista.mudarContextoDeVarias([2, 3], { fonte: 'youtube', titulo: '', detalhe: 'Ep 2' });
  igual(varias.editadas.map(f => f.id), [2, 3]);
  igual(lista.frase(2).contexto, { fonte: 'youtube', titulo: 'T', detalhe: 'Ep 2' });
  assert.strictEqual(lista.frase(2).streaming, 'youtube');
  await varias.pronta;
  assert.strictEqual(chamadas.at(-1)[0], 'editarVarias');
  igual(lista.criterio().fonte, 'all');
});

test('receber do armazenamento: sem conta recarrega tudo; com conta só acrescenta as que faltam, na frente', () => {
  const { lista, avisos } = abrir(FRASES);
  lista.receberDoArmazenamento([{ id: 9, texto: 'só esta' }], { comConta: false });
  igual(ids(lista), [9]);
  lista.receberDoArmazenamento([{ id: 9, texto: 'só esta' }], { comConta: true });
  igual(avisos, ['carregou']);
  lista.receberDoArmazenamento([{ id: 9 }, { id: 10, texto: 'nova' }], { comConta: true });
  igual(ids(lista), [10, 9]);
  igual(avisos, ['carregou', 'carregou']);
});

test('com uma Frase sendo gravada, o aviso do disco muda as outras na hora e deixa essa como está aqui', () => {
  const { lista, avisos } = abrir(FRASES.slice(0, 3));
  lista.definirPalavras(1, ['frase@0']);
  avisos.length = 0;
  const doDisco = [{ ...FRASES[0] }, { ...FRASES[1], keywords: ['2@1'] }, FRASES[2], { id: 9, texto: 'nova' }];
  lista.receberDoArmazenamento(doDisco, { comConta: false, emGravacao: new Set(['1']) });
  igual(ids(lista), [1, 2, 3, 9]);
  igual([1, 2].map(lista.palavras), [['frase@0'], ['2@1']]);
  igual(lista.frase(1).keywords, ['frase@0']);
  igual(avisos, ['carregou']);
});

for (const comConta of [false, true]) {
  test(`a Frase que está sendo apagada não volta com o aviso do disco, ${comConta ? 'com' : 'sem'} conta`, () => {
    const { lista } = abrir(FRASES.slice(0, 3));
    lista.apagar([2]);
    lista.receberDoArmazenamento([{ id: 9, texto: 'nova' }, ...FRASES.slice(0, 3)], { comConta, emGravacao: new Set(['2']) });
    igual(ids(lista), [9, 1, 3]);
  });
}

test('o aviso que só traz a Frase que está sendo gravada não redesenha a lista', () => {
  const { lista, avisos } = abrir(FRASES.slice(0, 2));
  lista.definirPalavras(1, ['frase@0', '1@1']);
  avisos.length = 0;
  const naOrdemDoChrome = ({ id, texto, contexto }) => ({ contexto, id, texto });
  const doDisco = [{ ...FRASES[0], keywords: ['frase@0'] }, naOrdemDoChrome(FRASES[1])];
  lista.receberDoArmazenamento(doDisco, { comConta: false, emGravacao: new Set(['1']) });
  igual(lista.palavras(1), ['frase@0', '1@1']);
  igual(avisos, []);
});

test('com parte da página marcada, Selecionar página marca a página inteira', () => {
  const { lista } = abrir(FRASES);
  lista.marcar(5, true);
  lista.alternarPagina();
  igual(lista.idsSelecionados().sort(), [4, 5]);
});

test('com Ocultar enviadas ligado, a frase marcada como enviada sai da lista visível', async () => {
  const { lista } = abrir(FRASES);
  lista.mudarCriterio({ esconderEnviadas: true });
  await lista.marcarEnviadas([5]);
  igual(lista.visiveis().map(f => f.id), [4, 3, 2, 1]);
});

test('com uma busca, mudar o texto refaz a lista visível', () => {
  const { lista } = abrir(FRASES);
  lista.mudarCriterio({ busca: 'frase' });
  lista.mudarTexto(5, 'outra coisa', 'Inglês', []);
  igual(lista.visiveis().map(f => f.id), [4, 3, 2, 1]);
});

test('apagar a única frase da última página volta para a página que ainda existe', async () => {
  const { lista } = abrir(FRASES);
  lista.irPara(3);
  await lista.apagar([1]);
  assert.strictEqual(lista.pagina(), 2);
});

test('mudar o contexto de modo que a fonte filtrada some volta o filtro a Todas', async () => {
  const { lista } = abrir(FRASES);
  lista.mudarCriterio({ fonte: 'web' });
  await lista.mudarContextoDeVarias([2, 4], { fonte: 'youtube', titulo: '', detalhe: '' }).pronta;
  assert.strictEqual(lista.criterio().fonte, 'all');
});

test('carregar de novo esquece as Palavras que a frase não tem mais', () => {
  const { lista } = abrir([{ id: 1, texto: 'a b', keywords: ['b@1'] }]);
  lista.carregou([{ id: 1, texto: 'a b' }]);
  igual(lista.palavras(1), []);
});

test('frasesPorId acha a frase mesmo com o id em texto', () => {
  const { lista } = abrir(FRASES);
  igual(lista.frasesPorId(['2']).map(f => f.id), [2]);
});

test('o contexto de várias sem fonte guarda a fonte gravada', async () => {
  const { lista } = abrir(FRASES.map(f => ({ ...f, streaming: 'web' })));
  lista.mudarContextoDeVarias([2], { fonte: '', titulo: 'T', detalhe: '' });
  assert.strictEqual(lista.frase(2).streaming, 'web');
});
