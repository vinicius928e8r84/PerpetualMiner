'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const test = require('node:test');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const CATALOGOS = ['catalogo', 'catalogo-configuracoes', 'catalogo-anki', 'catalogo-boas-vindas', 'catalogo-envio', 'catalogo-nivel', 'catalogo-relato'];
const AINDA_SEM_INGLES = ['catalogo', 'catalogo-anki', 'catalogo-envio'];
const SUPERFICIES = ['background.js', 'manifest.json', 'popup/popup.html', 'painel/painel.html', 'bookreader/bookreader.html'];
const SO_DO_PORTUGUES = /[ãõáâàéêíóôúç]|\b(?:não|você|para|com|uma?|frases?|chave|conta|cartão|cartões|computador|tente|sem)\b/i;

const ler = arquivo => fs.readFileSync(path.join(RAIZ, arquivo), 'utf8');
const temIngles = nome => fs.existsSync(path.join(RAIZ, `lib/voz/${nome}.en.js`));

function folhas(entrada, nome) {
  if (typeof entrada === 'string') return { [nome]: entrada };
  return Object.assign({}, ...Object.entries(entrada).map(([parte, dentro]) => folhas(dentro, nome ? `${nome}.${parte}` : parte)));
}

function textosPorArquivo(sufixo, catalogoLido, lerFonte) {
  const contexto = vm.createContext({ PerpetualMiner: {} });
  const vistos = new Set();
  const porArquivo = Object.fromEntries(CATALOGOS.filter(nome => !sufixo || temIngles(nome)).map(nome => {
    vm.runInContext(lerFonte(`lib/voz/${nome}${sufixo}.js`), contexto);
    const novos = Object.entries(folhas(contexto.PerpetualMiner[catalogoLido], '')).filter(([id]) => !vistos.has(id));
    novos.forEach(([id]) => vistos.add(id));
    return [nome, Object.fromEntries(novos)];
  }));
  return { porArquivo, final: folhas(contexto.PerpetualMiner[catalogoLido], '') };
}

function camposDe(modelo) {
  const campos = [...modelo.matchAll(/\{([^{}]+)\}/g)].map(([, corpo]) => corpo.split('|'));
  const nomes = lista => [...new Set(lista.map(([nome]) => nome))].sort();
  return { valores: nomes(campos.filter(partes => partes.length === 1)), plurais: nomes(campos.filter(partes => partes.length > 1)) };
}

const pluralSemAsDuasFormas = modelo => [...modelo.matchAll(/\{([^{}]+\|[^{}]*)\}/g)].some(([, corpo]) => corpo.split('|').length !== 3);

const semNomesDeCampo = modelo => modelo.replace(/\{[^{}|]+/g, '{');

function problemaDoTexto(portugues, ingles) {
  if (ingles === undefined) return 'sem inglês';
  if (portugues === undefined) return 'só existe em inglês';
  if ((portugues === '') !== (ingles === '')) return 'vazio só numa das línguas';
  if (JSON.stringify(camposDe(portugues)) !== JSON.stringify(camposDe(ingles))) return 'campos ou plurais diferentes';
  if (pluralSemAsDuasFormas(ingles)) return 'plural sem as duas formas';
  if (SO_DO_PORTUGUES.test(semNomesDeCampo(ingles))) return 'português no inglês';
  return null;
}

const problemas = (portugues, ingles) => [...new Set([...Object.keys(portugues), ...Object.keys(ingles)])]
  .map(id => [id, problemaDoTexto(portugues[id], ingles[id])]).filter(([, problema]) => problema).map(([id, problema]) => `${id}: ${problema}`);

function oQueFaltaParaLigar({ semIngles, superficies }) {
  const faltas = semIngles.map(nome => `lib/voz/${nome}.js não tem inglês`);
  for (const [arquivo, texto] of Object.entries(superficies)) {
    const pedidos = ['lingua.js', ...CATALOGOS.filter(nome => texto.includes(`lib/voz/${nome}.js`)).map(nome => `${nome}.en.js`)];
    faltas.push(...pedidos.filter(pedido => !texto.includes(`lib/voz/${pedido}`)).map(pedido => `${arquivo} não carrega lib/voz/${pedido}`));
  }
  return faltas;
}

function paridade(lerFonte = ler) {
  const portugues = textosPorArquivo('', 'CATALOGO_DA_VOZ', lerFonte);
  const ingles = textosPorArquivo('.en', 'CATALOGO_DA_VOZ_EM_INGLES', lerFonte);
  const semIngles = new Set(AINDA_SEM_INGLES.flatMap(nome => Object.keys(portugues.porArquivo[nome])));
  const finalEmPortugues = Object.fromEntries(Object.entries(portugues.final).filter(([id]) => !semIngles.has(id)));
  const deCadaArquivo = CATALOGOS.filter(temIngles).flatMap(nome => problemas(portugues.porArquivo[nome], ingles.porArquivo[nome]));
  return {
    portugues: portugues.porArquivo, ingles: ingles.porArquivo,
    problemas: [...new Set([...deCadaArquivo, ...problemas(finalEmPortugues, ingles.final)])],
  };
}

const { portugues: EM_PORTUGUES, ingles: EM_INGLES } = paridade();

test('os catálogos deste teste são os da pasta', () => {
  const naPasta = fs.readdirSync(path.join(RAIZ, 'lib/voz')).filter(nome => /^catalogo.*\.js$/.test(nome) && !nome.endsWith('.en.js')).map(nome => nome.replace(/\.js$/, ''));
  assert.deepStrictEqual(naPasta.sort(), [...CATALOGOS].sort());
  for (const nome of CATALOGOS) assert(Object.keys(EM_PORTUGUES[nome]).length > 0, `não li os textos de ${nome}.js`);
});

test('todo catálogo tem o inglês ao lado, ou está na lista do que ainda falta', () => {
  assert.deepStrictEqual(CATALOGOS.filter(nome => !temIngles(nome)), AINDA_SEM_INGLES);
});

for (const nome of CATALOGOS.filter(temIngles)) {
  test(`${nome}: todo texto existe nas duas línguas, com os mesmos campos e plurais`, () => {
    assert.deepStrictEqual(problemas(EM_PORTUGUES[nome], EM_INGLES[nome]), []);
  });
}

test('o catálogo final, com todos os arquivos carregados, tem os mesmos textos nas duas línguas', () => {
  assert.deepStrictEqual(paridade().problemas, []);
});

test('a paridade aponta cada tipo de diferença', () => {
  const portugues = { igual: '{n} {n|frase|frases}', falta: 'a', vazio: '', campo: 'Oi, {nome}', plural: '{n} {n|frase|frases}', forma: '{n|a|b}', cru: 'Sem conta', nomeDoCampo: 'Agora é {para}', cruNoPlural: '{n|frase|frases}' };
  const ingles = { igual: '{n} {n|sentence|sentences}', sobra: 'b', vazio: 'x', campo: 'Hi, {name}', plural: '{n} sentences', forma: '{n|a}', cru: 'Sem conta', nomeDoCampo: 'Now {para}', cruNoPlural: '{n|frase|frases}' };
  assert.deepStrictEqual(problemas(portugues, ingles), [
    'falta: sem inglês', 'vazio: vazio só numa das línguas', 'campo: campos ou plurais diferentes', 'plural: campos ou plurais diferentes',
    'forma: plural sem as duas formas', 'cru: português no inglês', 'cruNoPlural: português no inglês', 'sobra: só existe em inglês',
  ]);
});

const comFonteTrocada = (arquivo, trocar) => pedido => {
  if (pedido !== arquivo) return ler(pedido);
  const trocada = trocar(ler(pedido));
  assert.notStrictEqual(trocada, ler(pedido), `a troca em ${arquivo} não pegou`);
  return trocada;
};

test('um arquivo em inglês que apaga os textos de outro aparece', () => {
  for (const [id, parte, sumida] of [['ONB-03', "envio: 'Send your first card'", 'minerar'], ['ONB-13', "enviado: 'sent'", 'feito']]) {
    const semEstender = comFonteTrocada('lib/voz/catalogo-nivel.en.js',
      fonte => fonte.replace(`Object.assign(raiz.CATALOGO_DA_VOZ_EM_INGLES['${id}'], { ${parte} })`, `{ ${parte} }`));
    assert(paridade(semEstender).problemas.includes(`${id}.${sumida}: sem inglês`), `${id} apagado passou`);
  }
});

test('um arquivo em inglês que repete o texto de outro com um erro aparece', () => {
  const repetido = comFonteTrocada('lib/voz/catalogo-relato.en.js',
    fonte => `${fonte}\nglobalThis.PerpetualMiner.CATALOGO_DA_VOZ_EM_INGLES['ONB-02'] = { pular: 'Pular sem conta', comecar: 'Get started' };`);
  assert.deepStrictEqual(paridade(repetido).problemas, ['ONB-02.pular: português no inglês']);
});

test('o inglês só liga com todos os catálogos prontos e carregados em todas as telas', () => {
  const contexto = vm.createContext({ PerpetualMiner: {} });
  vm.runInContext(ler('lib/voz/lingua.js'), contexto);
  const superficies = Object.fromEntries(SUPERFICIES.map(arquivo => [arquivo, ler(arquivo)]));
  if (contexto.PerpetualMiner.LinguaDaInterface.PRIMEIRA_VERSAO_BILINGUE === null) return;
  assert.deepStrictEqual(oQueFaltaParaLigar({ semIngles: AINDA_SEM_INGLES, superficies }), []);
});

test('o que falta para ligar o inglês sai pelo nome', () => {
  assert.deepStrictEqual(oQueFaltaParaLigar({
    semIngles: ['catalogo-anki'],
    superficies: { 'a.html': 'lib/voz/catalogo.js lib/voz/texto.js', 'b.html': 'lib/voz/catalogo.js lib/voz/catalogo.en.js lib/voz/lingua.js' },
  }), ['lib/voz/catalogo-anki.js não tem inglês', 'a.html não carrega lib/voz/lingua.js', 'a.html não carrega lib/voz/catalogo.en.js']);
});
