'use strict';

function conversaCriar(raiz, umaSo = false) {
  return { raiz, umaSo };
}

function conversaTexto(texto) {
  return el('p', 'fala__texto', ...comAtalho(texto));
}

function conversaEco(linha, rotulo) {
  linha.querySelector('.fala__botoes').replaceWith(el('p', 'fala__resposta', rotulo));
}

function conversaBotao(linha, opcoes) {
  return botao({
    ...opcoes,
    aoClicar: () => {
      if (opcoes.eco) conversaEco(linha, opcoes.rotulo);
      opcoes.aoClicar(linha);
    },
  });
}

function conversaAnexos(linha, { extra, botoes, rodape }) {
  if (extra) linha.append(extra);
  if (botoes) linha.append(el('div', 'fala__botoes', ...botoes.map(opcoes => conversaBotao(linha, opcoes))));
  if (rodape) linha.append(el('p', 'fala__rodape', rodape));
}

function conversaDizer(conversa, texto, anexos = {}) {
  const linha = el('div', 'fala', conversaTexto(texto));
  conversaAnexos(linha, anexos);
  if (conversa.umaSo) conversa.raiz.replaceChildren();
  conversa.raiz.append(linha);
  conversaRolar(conversa);
  return linha;
}

function conversaRolar(conversa) {
  conversa.raiz.scrollTop = conversa.raiz.scrollHeight;
}

function conversaTrocarTexto(linha, texto) {
  linha.replaceChildren(conversaTexto(texto));
}
