'use strict';

const fs = require('fs');
const path = require('path');
const { LIMITES } = require('./medidas');

const CAMPOS_OBRIGATORIOS = [
  'slug', 'nome', 'post', 'convite', 'visual.tipo',
  'dor.gancho', 'dor.tela', 'dor.telaDaFala', 'dor.fala', 'dor.curta', 'dor.texto',
  'solucao.titulo', 'solucao.texto',
  'resultado.texto', 'resultado.tela', 'resultado.fala',
  'precisa.curto', 'precisa.texto', 'cuidado.texto',
];
const CAMPOS_DO_PASSO = ['curto', 'texto', 'tela', 'fala'];
const PROMESSAS_FIXAS = ['solucao', 'resultado', 'precisa', 'cuidado'];
const PROVA_CURTA_DEMAIS = 12;
const FALA_DO_PRODUTO = /perpetualminer|\bextens[ãa]o\b|\bo app\b/i;
const EXAGERO = /garantid|fluente|sem esforço|revolucion|milagr|\bo melhor\b|\bo único\b|\b100 ?%|\bgrátis\b|\bgratuit/i;
const NUMERO = /\d+/g;

const semEspacoSobrando = texto => texto.replace(/\s+/g, ' ');
const valorEm = (ficha, caminho) => caminho.split('.').reduce((dentro, chave) => dentro?.[chave], ficha);
const ehTexto = valor => typeof valor === 'string' && valor.trim().length > 0;

function promessasDaFicha(ficha) {
  const fixas = PROMESSAS_FIXAS.map(nome => ({ nome, ...ficha[nome] }));
  const passos = ficha.passos.map((passo, i) => ({ nome: `passos[${i + 1}]`, ...passo }));
  return [...fixas, ...passos];
}

const textosDaPromessa = ({ titulo, curto, texto, tela, fala }) => [titulo, curto, texto, tela, fala].filter(ehTexto);

function camposQueFaltam(ficha) {
  const passos = Array.isArray(ficha.passos) ? ficha.passos : [];
  const caminhos = [...CAMPOS_OBRIGATORIOS, ...passos.flatMap((_, i) => CAMPOS_DO_PASSO.map(campo => `passos.${i}.${campo}`))];
  const faltam = caminhos.filter(caminho => !ehTexto(valorEm(ficha, caminho))).map(caminho => `falta o campo "${caminho}"`);
  return passos.length ? faltam : [...faltam, 'faltam os passos'];
}

function lerDoRepositorio(raiz, arquivo) {
  const inteiro = path.resolve(raiz, arquivo);
  const dentro = inteiro.startsWith(raiz + path.sep) && fs.existsSync(inteiro);
  return dentro ? fs.readFileSync(inteiro, 'utf8') : null;
}

const NAO_E_CODIGO = /\.(?:md|txt)$|^(?:docs|divulgacao)\//;

function problemaDaProva(raiz, nome, { arquivo = '', trecho = '' }) {
  if (NAO_E_CODIGO.test(arquivo)) return `a prova "${nome}" aponta para ${arquivo}, que não é código do produto`;
  const fonte = lerDoRepositorio(raiz, arquivo);
  if (fonte === null) return `a prova "${nome}" aponta para um arquivo que não existe: ${arquivo}`;
  if (trecho.length < PROVA_CURTA_DEMAIS) return `a prova "${nome}" tem um trecho curto demais para provar algo`;
  if (!semEspacoSobrando(fonte).includes(semEspacoSobrando(trecho))) return `a prova "${nome}" não está mais em ${arquivo}: ${trecho}`;
  return null;
}

const problemasDasProvas = (raiz, provas) => Object.entries(provas)
  .map(([nome, prova]) => problemaDaProva(raiz, nome, prova)).filter(Boolean);

function problemasDaPromessa(promessa, provas) {
  const citadas = promessa.prova || [];
  if (!citadas.length) return [`promessa sem prova em "${promessa.nome}": ${promessa.texto}`];
  const semCadastro = citadas.filter(nome => !provas[nome]).map(nome => `"${promessa.nome}" cita a prova "${nome}", que não está na ficha`);
  const provado = citadas.map(nome => provas[nome]?.trecho || '').join(' ');
  const semNumero = textosDaPromessa(promessa).flatMap(texto => texto.match(NUMERO) || [])
    .filter(numero => !(provado.match(NUMERO) || []).includes(numero))
    .map(numero => `"${promessa.nome}" diz ${numero}, e nenhuma prova dela tem esse número`);
  return [...semCadastro, ...semNumero];
}

function problemasDaDor(dor, convite) {
  const textos = [...Object.values(dor), convite].filter(ehTexto);
  const promete = textos.filter(texto => FALA_DO_PRODUTO.test(texto)).map(texto => `a dor e o convite não falam do produto (isso pede prova): ${texto}`);
  const numeros = textos.filter(texto => /\d/.test(texto)).map(texto => `número sem fonte: ${texto}`);
  return [...promete, ...numeros];
}

const todosOsTextos = ficha => [...promessasDaFicha(ficha).flatMap(textosDaPromessa), ...Object.values(ficha.dor), ficha.convite, ficha.nome];

function problemasDaFicha(ficha, raiz) {
  const faltam = camposQueFaltam(ficha);
  if (faltam.length) return faltam;
  const provas = ficha.provas || {};
  return [
    ...(/^[a-z0-9-]+$/.test(ficha.slug) ? [] : [`o slug "${ficha.slug}" só pode ter letras minúsculas, números e hífen`]),
    ...promessasDaFicha(ficha).flatMap(promessa => problemasDaPromessa(promessa, provas)),
    ...problemasDaDor(ficha.dor, ficha.convite),
    ...todosOsTextos(ficha).filter(texto => EXAGERO.test(texto)).map(texto => `promessa exagerada: ${texto}`),
    ...problemasDasProvas(raiz, provas),
  ];
}

const problemasDoProduto = (produto, raiz) => [
  ...problemasDaPromessa({ nome: 'assinatura', ...produto.assinatura }, produto.provas),
  ...problemasDasProvas(raiz, produto.provas),
];

function problemasDasPecas({ post, short, pagina }) {
  const medidas = [
    [post.letras, LIMITES.letrasDoPost, 'o post tem', 'letras'],
    [short.segundos, LIMITES.segundosDoShort, 'o Short dura', 'segundos'],
    [short.cenas[0].ate, LIMITES.segundosDoGancho, 'o gancho dura', 'segundos'],
    [Buffer.byteLength(pagina), LIMITES.bytesDaPagina, 'a página tem', 'bytes'],
  ];
  return medidas.filter(([valor, limite]) => valor > limite)
    .map(([valor, limite, comeco, unidade]) => `${comeco} ${valor} ${unidade}; o limite é ${limite}`);
}

module.exports = { problemasDaFicha, problemasDoProduto, problemasDasPecas };
