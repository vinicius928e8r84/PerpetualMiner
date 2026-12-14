'use strict';

const { ID_DA_EXTENSAO, colapsar } = require('./ficha.js');

const ENDERECO_DA_LOJA = 'https://chromewebstore.google.com/detail';
const BLOCO_DOS_DADOS = /AF_initDataCallback\(\{key: 'ds:0', hash: '\d+', data:(.*?), sideChannel/s;
const NOMES = { descricao: 'descrição', resumo: 'resumo', politica: 'política de privacidade', capturas: 'capturas de tela', icone: 'ícone', promoPequena: 'imagem promocional pequena', promoGrande: 'imagem promocional grande' };

const textoOuNada = valor => (typeof valor === 'string' ? valor : '');
const linkOuNada = valor => (typeof valor === 'string' && /^https:\/\//.test(valor) ? valor : '');

function dadosDaPagina(html) {
  const bloco = BLOCO_DOS_DADOS.exec(html);
  if (!bloco) throw new Error('a página pública da loja não traz o bloco de dados do item (o Google mudou a página?)');
  try {
    return JSON.parse(bloco[1]);
  } catch {
    throw new Error('o bloco de dados da página pública da loja não é JSON (o Google mudou a página?)');
  }
}

function fichaDaPaginaPublica(html, id = ID_DA_EXTENSAO) {
  const dados = dadosDaPagina(html);
  const item = dados?.[0];
  if (!Array.isArray(item) || item[0] !== id) throw new Error(`a página pública da loja não é a do item ${id}`);
  if (typeof dados[6] !== 'string' || typeof item[6] !== 'string') throw new Error('a página pública da loja não traz a descrição ou o resumo do item');
  return {
    descricao: dados[6],
    resumo: item[6],
    politica: textoOuNada(dados[33]),
    capturas: (Array.isArray(dados[5]) ? dados[5] : []).filter(captura => linkOuNada(captura?.[1])).length,
    icone: Boolean(linkOuNada(item[1])),
    promoPequena: Boolean(linkOuNada(item[5])),
    promoGrande: Boolean(linkOuNada(item[16])),
  };
}

async function lerFichaPublica({ buscar = (...args) => fetch(...args), agora = () => Date.now(), id = ID_DA_EXTENSAO } = {}) {
  const resposta = await buscar(`${ENDERECO_DA_LOJA}/${id}?hl=pt-BR&conferir=${agora()}`, { cache: 'no-store', headers: { 'accept-language': 'pt-BR' } });
  if (!resposta.ok) throw new Error(`a loja respondeu ${resposta.status} ao pedir a página pública`);
  return fichaDaPaginaPublica(await resposta.text(), id);
}

function diferencasDaFichaPublica(ficha, publica) {
  const diferentes = [];
  if (colapsar(ficha.descricao) !== colapsar(publica.descricao)) diferentes.push('descricao');
  if (colapsar(ficha.resumo) !== colapsar(publica.resumo)) diferentes.push('resumo');
  if (colapsar(ficha.politica) !== colapsar(publica.politica)) diferentes.push('politica');
  if (ficha.imagens.capturas.length !== publica.capturas) diferentes.push('capturas');
  for (const grupo of ['icone', 'promoPequena', 'promoGrande']) if (!publica[grupo]) diferentes.push(grupo);
  return diferentes;
}

const nomesDasDiferencas = chaves => chaves.map(chave => NOMES[chave]);

module.exports = { ENDERECO_DA_LOJA, fichaDaPaginaPublica, lerFichaPublica, diferencasDaFichaPublica, nomesDasDiferencas };
