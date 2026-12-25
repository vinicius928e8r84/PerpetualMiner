'use strict';

const fs = require('fs');
const path = require('path');
const { descricaoDe } = require('./textos');

const ESTILO = fs.readFileSync(path.join(__dirname, 'fontes', 'pagina.css'), 'utf8');
const COPIAR = fs.readFileSync(path.join(__dirname, 'fontes', 'copiar.js'), 'utf8').replace("'use strict';\n\n", '');

const escapar = texto => texto.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const letras = texto => [...texto].length;

function campo(rotulo, texto, { limite, copia } = {}) {
  const conta = limite ? ` <span class="conta">${letras(texto)} de ${limite} letras</span>` : '';
  const botao = copia ? '<button type="button">Copiar</button>' : '';
  return `<div class="campo"><div class="rotulo"><b>${rotulo}</b>${conta}${botao}</div><div class="texto">${escapar(texto)}</div></div>`;
}

const corpoHtml = html => `<div class="campo"><div class="rotulo"><b>Descrição</b></div><div class="corpo">${html}</div></div>`;

function ladoDeAntes(pagina, antes) {
  if (!antes) return '<p class="nada">Hoje não existe página em inglês nesta loja. Quem abre a página vê o texto em português.</p>';
  const resumo = antes.resumo ? campo('Resumo', antes.resumo) : '';
  const descricao = pagina.loja === 'loja' ? campo('Descrição', antes.descricao) : corpoHtml(antes.descricao);
  return `${campo('Título', antes.titulo)}${resumo}${descricao}`;
}

function ladoDeDepois(pagina, fonte, limites) {
  const descricao = descricaoDe(pagina, fonte).trimEnd();
  const daLoja = pagina.loja === 'loja';
  return [
    campo('Título', fonte.titulo[0], { limite: limites.titulo.maximo, copia: true }),
    campo(daLoja ? 'Resumo' : 'Resumo, para divulgar o link', fonte.resumo[0], { limite: limites.resumo.maximo, copia: true }),
    daLoja ? campo('Descrição', descricao, { copia: true }) : corpoHtml(descricao),
    campo(daLoja ? 'Legendas das capturas' : 'Legendas das fotos', fonte.legendas.map(([texto], i) => `${i + 1}. ${texto}`).join('\n'), { copia: true }),
  ].join('');
}

const prova = fonte => (fonte.startsWith('https://')
  ? ` <a href="${fonte}">Regra da loja</a>`
  : fonte && ` <code>${fonte}</code>`);

const listaDeMotivos = motivos => `<ol class="motivos">${motivos
  .map(([mudanca, motivo, fonte]) => `<li><b>${mudanca}</b> ${motivo}${prova(fonte)}</li>`).join('')}</ol>`;

function comparacao({ pagina, fonte }, antes, limites) {
  return `<section id="${pagina.id}"><h2>${pagina.nome}</h2><div class="lados">
<div class="lado"><h3>Antes</h3>${ladoDeAntes(pagina, antes[pagina.id])}</div>
<div class="lado novo"><h3>Novo</h3>${ladoDeDepois(pagina, fonte, limites[pagina.loja])}</div></div></section>`;
}

function montarPagina({ paginas, antes, motivos, limites, tituloDoAnkiWeb }) {
  const daLoja = loja => paginas.filter(({ pagina }) => pagina.loja === loja).map(item => comparacao(item, antes, limites)).join('\n');
  const atalhos = paginas.map(({ pagina }) => `<a href="#${pagina.id}">${pagina.nome}</a>`).join('');
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="generator" content="montar.js @generated">
<title>Textos das lojas: antes e depois</title><style>
${ESTILO}</style></head><body><header><h1>Textos das lojas: antes e depois</h1>
<p>“Antes” é o texto antigo. “Novo” é o que entra no lugar, pronto para copiar. Já aprovados: o texto do AnkiWeb, que entra no próximo envio, e o título e o resumo da Chrome Web Store em português, que entram na próxima versão da extensão. A descrição da Chrome Web Store se cola à mão no painel da loja. A página em inglês dessa loja ainda espera aprovação.</p><nav>${atalhos}</nav></header><main>
<section><h2>Chrome Web Store: o que mudou e por quê</h2>${listaDeMotivos(motivos.loja)}</section>
${daLoja('loja')}
<section><h2>AnkiWeb: o que mudou e por quê</h2>${listaDeMotivos(motivos.ankiweb)}
<p>O AnkiWeb tem uma página só para as duas línguas. O arquivo pronto, com as duas juntas, é <code>ankiweb/pagina.html</code>, e o título único é “${tituloDoAnkiWeb}”.</p></section>
${daLoja('ankiweb')}
</main><script>
${COPIAR}</script></body></html>
`;
}

module.exports = { montarPagina };
