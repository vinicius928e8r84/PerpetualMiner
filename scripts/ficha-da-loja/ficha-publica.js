'use strict';

const { ID_DA_EXTENSAO, colapsar } = require('./ficha.js');

const ENDERECO_DA_LOJA = 'https://chromewebstore.google.com/detail';
const BLOCO_DOS_DADOS = /AF_initDataCallback\(\{key: 'ds:0', hash: '\d+', data:(.*?), sideChannel/s;
const PRAZO_DA_LEITURA_EM_MS = 15000;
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

function itemDaPagina(dados, id) {
  const item = dados?.[0];
  if (!Array.isArray(item) || item[0] !== id) throw new Error(`a página pública da loja não é a do item ${id}`);
  return item;
}

function textosDaPagina(dados, item) {
  const [descricao, resumo] = [dados[6], item[6]];
  if ([descricao, resumo].some(texto => typeof texto !== 'string')) throw new Error('a página pública da loja não traz a descrição ou o resumo do item');
  return { descricao, resumo, politica: textoOuNada(dados[33]) };
}

const contarCapturas = capturas => (Array.isArray(capturas) ? capturas.filter(captura => linkOuNada(captura?.[1])).length : 0);

const imagensDaPagina = (dados, item) => ({
  capturas: contarCapturas(dados[5]),
  icone: Boolean(linkOuNada(item[1])),
  promoPequena: Boolean(linkOuNada(item[5])),
  promoGrande: Boolean(linkOuNada(item[16])),
});

function fichaDaPaginaPublica(html, id = ID_DA_EXTENSAO) {
  const dados = dadosDaPagina(html);
  const item = itemDaPagina(dados, id);
  return { ...textosDaPagina(dados, item), ...imagensDaPagina(dados, item) };
}

async function lerFichaPublica({ buscar = (...args) => fetch(...args), agora = () => Date.now(), id = ID_DA_EXTENSAO, prazo = PRAZO_DA_LEITURA_EM_MS } = {}) {
  const resposta = await buscar(`${ENDERECO_DA_LOJA}/${id}?hl=pt-BR&conferir=${agora()}`, { cache: 'no-store', headers: { 'accept-language': 'pt-BR' }, signal: AbortSignal.timeout(prazo) });
  if (!resposta.ok) throw new Error(`a loja respondeu ${resposta.status} ao pedir a página pública`);
  return fichaDaPaginaPublica(await resposta.text(), id);
}

const DIFERE = {
  descricao: (ficha, publica) => colapsar(ficha.descricao) !== colapsar(publica.descricao),
  resumo: (ficha, publica) => colapsar(ficha.resumo) !== colapsar(publica.resumo),
  politica: (ficha, publica) => colapsar(ficha.politica) !== colapsar(publica.politica),
  capturas: (ficha, publica) => ficha.imagens.capturas.length !== publica.capturas,
  icone: (ficha, publica) => !publica.icone,
  promoPequena: (ficha, publica) => !publica.promoPequena,
  promoGrande: (ficha, publica) => !publica.promoGrande,
};

const diferencasDaFichaPublica = (ficha, publica) => Object.keys(DIFERE).filter(campo => DIFERE[campo](ficha, publica));

const nomesDasDiferencas = chaves => chaves.map(chave => NOMES[chave]);

module.exports = { ENDERECO_DA_LOJA, fichaDaPaginaPublica, lerFichaPublica, diferencasDaFichaPublica, nomesDasDiferencas };
