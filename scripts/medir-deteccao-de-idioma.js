'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const RAIZ = path.resolve(__dirname, '..');
const ISO_DO_TATOEBA = {
  eng: 'en', fra: 'fr', spa: 'es', ita: 'it', por: 'pt', deu: 'de', nld: 'nl', pol: 'pl', tur: 'tr', swe: 'sv', ind: 'id',
  rus: 'ru', ukr: 'uk', jpn: 'ja', cmn: 'zh', kor: 'ko',
};
const FORA_DO_ALCANCE = ['dan', 'ron', 'fin', 'hun', 'ces', 'cat', 'vie'];
const COM_MODELO = ['en', 'fr', 'es', 'it', 'pt', 'de', 'nl', 'pl', 'tr', 'sv', 'id', 'ru', 'uk'];
const NOMES_PROPRIOS_DO_TATOEBA = new Set([
  'sami', 'ziri', 'yanni', 'skura', 'layla', 'fadil', 'mennad', 'rima', 'salima', 'leila', 'walid', 'tom', 'mary', 'john', 'boston', 'tomek', 'marie', 'maria', 'mario', 'tomás', 'maría',
  'том', 'тому', 'тома', 'тімі', 'мэри', 'мері', 'бостон', 'бостоне',
]);
const TRIGRAMAS_POR_IDIOMA = 400;
const ARQUIVO_DO_MODELO = path.join(RAIZ, 'lib', 'trigramas-dos-idiomas.js');
const LETRAS_DA_FRASE_CURTA = 80;
const AMOSTRA_POR_IDIOMA = 3000;
const AMOSTRA_DAS_LINHAS_CURTAS = 1000;
const SEM_ESPACO_ENTRE_PALAVRAS = ['ja', 'zh'];

const palavrasDe = texto => texto.normalize('NFC').toLowerCase().match(/\p{L}+/gu) || [];

function fraseCurta(linha, paridade) {
  const [id, , texto = ''] = linha.split('\t');
  const daMetade = Number(id) % 2 === paridade;
  const cabe = texto.length > 0 && texto.length <= LETRAS_DA_FRASE_CURTA;
  return daMetade && cabe ? texto : null;
}

async function frases(pasta, tatoeba, paridade) {
  const arquivo = path.join(pasta, `${tatoeba}.tsv`);
  if (!fs.existsSync(arquivo)) throw new Error(`falta ${arquivo}`);
  const lidas = [];
  for await (const linha of readline.createInterface({ input: fs.createReadStream(arquivo), crlfDelay: Infinity })) {
    const texto = fraseCurta(linha, paridade);
    if (texto) lidas.push(texto);
  }
  return lidas;
}

function amostraDe(lista, tamanho = AMOSTRA_POR_IDIOMA) {
  const passo = Math.max(1, Math.floor(lista.length / tamanho));
  return lista.filter((_, i) => i % passo === 0).slice(0, tamanho);
}

function trigramasDaPalavra(palavra) {
  const letras = [...` ${palavra} `];
  return letras.slice(2).map((_, i) => letras.slice(i, i + 3).join(''));
}

function trigramasMaisComuns(treino) {
  const vezes = new Map();
  const trigramas = treino.flatMap(palavrasDe).filter(palavra => !NOMES_PROPRIOS_DO_TATOEBA.has(palavra)).flatMap(trigramasDaPalavra);
  for (const trigrama of trigramas) vezes.set(trigrama, (vezes.get(trigrama) || 0) + 1);
  return [...vezes].sort((a, b) => b[1] - a[1]).slice(0, TRIGRAMAS_POR_IDIOMA).map(([trigrama]) => trigrama).join('');
}

async function gerarModelo(pasta) {
  const linhas = [];
  for (const [tatoeba, codigo] of Object.entries(ISO_DO_TATOEBA).filter(([, c]) => COM_MODELO.includes(c))) {
    linhas.push(`    ${codigo}: '${trigramasMaisComuns(await frases(pasta, tatoeba, 0))}',`);
  }
  fs.writeFileSync(ARQUIVO_DO_MODELO, `'use strict';

(function (raiz) {
  raiz.TRIGRAMAS_DOS_IDIOMAS = Object.freeze({
${linhas.join('\n')}
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
`);
}

function carregarODetector() {
  require(path.join(RAIZ, 'lib', 'idioma.js'));
  require(path.join(RAIZ, 'lib', 'trigramas-dos-idiomas.js'));
  return globalThis.PerpetualMiner.identificarIdioma;
}

const porCento = (n, total) => `${(100 * n / total).toFixed(1)}%`;

function contar(achados, esperado) {
  const total = achados.length;
  const quantos = passa => porCento(achados.filter(passa).length, total);
  return {
    certo: quantos(a => a === esperado),
    incerto: quantos(a => a === null),
    errado: quantos(a => a !== null && a !== esperado),
    ingles: quantos(a => a === 'en'),
    russo: quantos(a => a === 'ru'),
    outro: quantos(a => ![null, 'en', 'ru'].includes(a)),
  };
}

function tabela(titulo, colunas, linhas) {
  console.log(`\n| ${titulo} | Frases | ${colunas.join(' | ')} |`);
  console.log(`|${'---|'.repeat(colunas.length + 2)}`);
  for (const [codigo, total, valores] of linhas) console.log(`| ${codigo} | ${total} | ${valores.join(' | ')} |`);
}

function linhaDoIdioma(identificar, codigo, amostra) {
  const so = contar(amostra.map(texto => identificar(texto)), codigo);
  const com = contar(amostra.map(texto => identificar(texto, codigo)), codigo);
  return [codigo, amostra.length, [so.certo, so.incerto, so.errado, com.certo, com.errado]];
}

function linhaDasCurtas(identificar, codigo, lista) {
  const curtas = amostraDe(lista.filter(texto => palavrasDe(texto).length <= 2), AMOSTRA_DAS_LINHAS_CURTAS);
  const v = contar(curtas.map(texto => identificar(texto)), codigo);
  return [codigo, curtas.length, [v.certo, v.incerto, v.errado]];
}

function linhaSemModelo(identificar, tatoeba, amostra) {
  const v = contar(amostra.map(texto => identificar(texto)), tatoeba);
  return [tatoeba, amostra.length, [v.incerto, v.ingles, v.russo, v.outro]];
}

async function medir(pasta) {
  const identificar = carregarODetector();
  const porIdioma = [];
  const curtas = [];
  const semModelo = [];
  for (const [tatoeba, codigo] of Object.entries(ISO_DO_TATOEBA)) {
    const lista = await frases(pasta, tatoeba, 1);
    porIdioma.push(linhaDoIdioma(identificar, codigo, amostraDe(lista)));
    if (!SEM_ESPACO_ENTRE_PALAVRAS.includes(codigo)) curtas.push(linhaDasCurtas(identificar, codigo, lista));
  }
  for (const tatoeba of FORA_DO_ALCANCE) semModelo.push(linhaSemModelo(identificar, tatoeba, amostraDe(await frases(pasta, tatoeba, 1))));
  tabela('Idioma', ['Certo', 'Incerto', 'Errado', 'Certo com o declarado', 'Errado com o declarado'], porIdioma);
  tabela('Linhas de 1 ou 2 palavras', ['Certo', 'Incerto', 'Errado'], curtas);
  tabela('Idioma sem modelo', ['Incerto', 'Dito Inglês', 'Dito Russo', 'Dito outro Idioma'], semModelo);
}

const [modo, pasta] = process.argv.slice(2);
const MODOS = { modelo: gerarModelo, medir };
if (!Object.hasOwn(MODOS, modo ?? '')) {
  console.error('uso: node scripts/medir-deteccao-de-idioma.js modelo|medir <pasta com os .tsv do Tatoeba>');
  process.exit(2);
}
MODOS[modo](pasta);
