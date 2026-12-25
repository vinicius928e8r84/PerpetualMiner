'use strict';

const fs = require('fs');
const path = require('path');

const lerFonte = nome => JSON.parse(fs.readFileSync(path.join(__dirname, 'fontes', `${nome}.json`), 'utf8'));

const PAGINAS = Object.freeze([
  { id: 'loja-pt', loja: 'loja', pasta: 'chrome-web-store/pt-BR', nome: 'Chrome Web Store, português' },
  { id: 'loja-en', loja: 'loja', pasta: 'chrome-web-store/en', nome: 'Chrome Web Store, inglês' },
  { id: 'ankiweb-pt', loja: 'ankiweb', pasta: 'ankiweb/pt-BR', nome: 'AnkiWeb, português' },
  { id: 'ankiweb-en', loja: 'ankiweb', pasta: 'ankiweb/en', nome: 'AnkiWeb, inglês' },
]);

const juntar = frases => frases.map(([texto]) => texto).join(' ');

function descricaoEmTexto(blocos) {
  let saida = '';
  let anterior = '';
  for (const bloco of blocos) {
    const tipo = Object.keys(bloco)[0];
    const linha = tipo === 'h' ? bloco.h : `${tipo === 'li' ? '• ' : ''}${juntar(bloco[tipo])}`;
    const colado = anterior === 'h' || (anterior === 'li' && tipo === 'li');
    saida += `${anterior && !colado ? '\n' : ''}${linha}\n`;
    anterior = tipo;
  }
  return saida;
}

const EM_HTML = {
  h: titulo => `<p><b>${titulo}</b></p>`,
  p: frases => `<p>${juntar(frases)}</p>`,
  li: frases => `  <li>${juntar(frases)}</li>`,
  passos: passos => `<p>${passos.map(([texto], i) => `${i + 1}. ${texto}`).join('<br>\n')}</p>`,
};

function descricaoEmHtml(blocos) {
  const linhas = [];
  let naLista = false;
  for (const bloco of blocos) {
    const tipo = Object.keys(bloco)[0];
    if ((tipo === 'li') !== naLista) linhas.push(naLista ? '</ul>' : '<ul>');
    naLista = tipo === 'li';
    linhas.push(EM_HTML[tipo](bloco[tipo]));
  }
  if (naLista) linhas.push('</ul>');
  return `${linhas.join('\n')}\n`;
}

const descricaoDe = (pagina, fonte) => (pagina.loja === 'loja' ? descricaoEmTexto : descricaoEmHtml)(fonte.descricao);

function frasesDe(fonte) {
  const doCorpo = fonte.descricao.flatMap(bloco => bloco.p || bloco.li || bloco.passos || []);
  return [
    { onde: 'título', frases: [fonte.titulo] },
    { onde: 'resumo', frases: [fonte.resumo] },
    { onde: 'descrição', frases: doCorpo },
    { onde: 'legenda', frases: fonte.legendas },
  ].flatMap(({ onde, frases }) => frases.map(([texto, provas]) => ({ onde, texto, provas: provas.split(' ').filter(Boolean) })));
}

module.exports = { PAGINAS, lerFonte, descricaoDe, frasesDe };
