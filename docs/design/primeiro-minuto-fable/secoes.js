'use strict';

const SECAO_SELOS = {
  fazendo: ['lendo', 'Fazendo o Cartão'],
  pronto: ['info', 'Cartão pronto'],
  'no-anki': ['ok', 'No Anki'],
};

function secaoMoldura(titulo, complemento, ...conteudo) {
  const cabeca = el('div', 'secao__cabeca', el('h1', 'secao__titulo', titulo), complemento);
  return el('div', 'secao', cabeca, ...conteudo);
}

function secaoSeloDoCartao(cartao) {
  const [tom, texto] = SECAO_SELOS[cartao.estado];
  return selo(tom, texto);
}

function secaoLinhaDaFrase(cartao, posicao, aoEscolher) {
  const texto = el('div', 'veio-frase__texto');
  PerpetualMiner.Veio.escreverFrase(texto, cartao.frase.texto, cartao.frase.termo);
  const contexto = el('div', 'veio-frase__contexto', icone('youtube'), Proto.dados.video.titulo);
  const quadro = cenaMontar(cartao.frase.plano);
  quadro.classList.add('secao-frase__quadro');
  const linha = el(aoEscolher ? 'button' : 'div', 'veio-frase secao-frase', quadro, el('div', '', texto, contexto), secaoSeloDoCartao(cartao));
  if (aoEscolher) linha.addEventListener('click', () => aoEscolher(posicao));
  return linha;
}

function secaoVazia() {
  return el('div', 'veio-vazio', icone('frases'), el('p', 'veio-vazio__titulo', 'Nenhuma Frase ainda'));
}

function secaoFrases(aoEscolher) {
  const { cartoes } = Proto.estado;
  if (!cartoes.length) return secaoVazia();
  return el('div', 'secao-frases', ...cartoes.map((cartao, posicao) => secaoLinhaDaFrase(cartao, posicao, aoEscolher)));
}

function secaoAjustes() {
  const nivel = Proto.dados.niveis[Proto.estado.nivel].nome;
  return [
    ['Idioma do Cartão', 'Inglês', 'pela legenda'],
    ['Idioma da tradução', 'Português', 'pelo navegador'],
    ['Atalho de minerar', teclas(), 'de fábrica'],
    ['Nível', nivel, fluxoMudouDeNivel() ? 'pela sua resposta' : 'para começar'],
    ['Baralho', Proto.dados.baralho, 'criado pelo Idioma'],
  ];
}

function secaoAjuste([nome, valor, origem]) {
  return el('div', 'secao-ajuste', el('span', 'secao-ajuste__nome', nome), el('b', '', valor), el('span', 'secao-ajuste__origem', origem));
}

function secaoConfiguracoes() {
  const preenchido = el('span', 'veio-selo veio-selo--parte', icone('ia'), 'preenchido pela IA');
  return secaoMoldura('Configurações', preenchido, el('div', 'secao-ajustes', ...secaoAjustes().map(secaoAjuste)));
}
