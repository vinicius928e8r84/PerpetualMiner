'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ID_DA_EXTENSAO = 'ohpoogiccjmdgilgegholdidgfhjkadf';
const ARQUIVO_DA_DESCRICAO = 'docs/loja/descricao.txt';
const ARQUIVO_DA_FICHA = 'docs/loja/ficha.json';
const ARQUIVO_DAS_PERMISSOES = 'docs/loja/permissoes.md';
const ARQUIVO_DAS_IMAGENS = 'e2e/loja/imagens.js';
const PASTA_DAS_IMAGENS = 'docs/loja';
const CAMPOS_DE_TEXTO = ['descricao', 'finalidadeUnica', 'hostPermission', 'politica'];
const NOMES = {
  descricao: 'descrição',
  resumo: 'resumo',
  finalidadeUnica: 'finalidade única',
  hostPermission: 'justificativa dos hosts',
  politica: 'política de privacidade',
};

const colapsar = texto => String(texto ?? '').replace(/\s+/g, ' ').trim();
const semCrases = texto => texto.replace(/`/g, '');
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function justificativasDasPermissoes(markdown, permissoes) {
  const linhas = markdown.split('\n').map(linha => /^\| `([A-Za-z]+)`(?: \(opcional\))? \| (.+) \|$/.exec(linha)).filter(Boolean);
  const porNome = new Map(linhas.map(([, nome, texto]) => [nome, semCrases(texto)]));
  return Object.fromEntries(permissoes.map(nome => [nome, porNome.get(nome)]).filter(([, texto]) => texto));
}

function hostPermission(markdown) {
  const bloco = markdown.match(/\*\*Campo "Host permission use"\*\*[^\n]*\n\n> ([^\n]*)/);
  if (!bloco) throw new Error(`falta o bloco "Host permission use" em ${ARQUIVO_DAS_PERMISSOES}`);
  return semCrases(bloco[1]);
}

function imagensDoRepositorio(raiz) {
  const { IMAGENS } = require(path.resolve(raiz, ARQUIVO_DAS_IMAGENS));
  const doArquivo = chave => {
    const caminho = path.join(raiz, PASTA_DAS_IMAGENS, IMAGENS[chave].arquivo);
    return { arquivo: caminho, nome: IMAGENS[chave].arquivo, sha256: sha256(fs.readFileSync(caminho)) };
  };
  return {
    icone: [doArquivo('icone')],
    capturas: ['captura1', 'captura2', 'captura3', 'captura4', 'captura5'].map(doArquivo),
    promoPequena: [doArquivo('promo')],
    promoGrande: [doArquivo('promoGrande')],
  };
}

function fichaDoRepositorio(raiz) {
  const ler = caminho => fs.readFileSync(path.join(raiz, caminho), 'utf8');
  const manifesto = JSON.parse(ler('manifest.json'));
  const fixos = JSON.parse(ler(ARQUIVO_DA_FICHA));
  const permissoes = ler(ARQUIVO_DAS_PERMISSOES);
  const nomesDasPermissoes = [...manifesto.permissions, ...(manifesto.optional_permissions ?? [])];
  return {
    descricao: ler(ARQUIVO_DA_DESCRICAO).trim(),
    resumo: manifesto.description,
    politica: fixos.politica,
    finalidadeUnica: fixos.finalidadeUnica,
    justificativas: justificativasDasPermissoes(permissoes, nomesDasPermissoes),
    hostPermission: hostPermission(permissoes),
    imagens: imagensDoRepositorio(raiz),
  };
}

function arquivosDaFicha(raiz, ficha) {
  const imagens = Object.values(ficha.imagens).flat().map(imagem => path.relative(raiz, imagem.arquivo));
  return ['manifest.json', ARQUIVO_DA_DESCRICAO, ARQUIVO_DA_FICHA, ARQUIVO_DAS_PERMISSOES, ARQUIVO_DAS_IMAGENS, ...imagens];
}

function camposQueDiferem(ficha, lido) {
  const textos = CAMPOS_DE_TEXTO.filter(campo => colapsar(ficha[campo]) !== colapsar(lido[campo]));
  const permissoes = Object.keys(ficha.justificativas).filter(nome => colapsar(ficha.justificativas[nome]) !== colapsar(lido.justificativas?.[nome]));
  return { textos, permissoes };
}

const hashesDasImagens = imagens => Object.fromEntries(Object.entries(imagens).map(([grupo, arquivos]) => [grupo, arquivos.map(arquivo => arquivo.sha256)]));

function imagensQueMudaram(imagens, registradas) {
  const hashes = hashesDasImagens(imagens);
  return Object.keys(hashes).filter(grupo => JSON.stringify(hashes[grupo]) !== JSON.stringify(registradas?.[grupo]));
}

function impressaoDaFicha(ficha) {
  const textos = CAMPOS_DE_TEXTO.map(campo => [campo, colapsar(ficha[campo])]);
  const justificativas = Object.keys(ficha.justificativas).sort().map(nome => [nome, colapsar(ficha.justificativas[nome])]);
  return sha256(JSON.stringify({ textos, justificativas, imagens: hashesDasImagens(ficha.imagens) }));
}

module.exports = { ID_DA_EXTENSAO, ARQUIVO_DA_DESCRICAO, ARQUIVO_DA_FICHA, ARQUIVO_DAS_PERMISSOES, NOMES, colapsar, justificativasDasPermissoes, hostPermission, fichaDoRepositorio, arquivosDaFicha, camposQueDiferem, hashesDasImagens, imagensQueMudaram, impressaoDaFicha };
