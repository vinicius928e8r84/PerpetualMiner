#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { PAGINAS, lerFonte, descricaoDe, frasesDe } = require('./textos');
const { montarPagina } = require('./pagina');

const semEtiquetas = texto => texto.replace(/<[^>]+>/g, '');
const naTabela = texto => semEtiquetas(texto).replace(/\|/g, '\\|');

function tabelaDeProvas(paginas, provas) {
  const partes = ['Feito por `montar.js` a partir de `fontes/`. Cada frase tem o arquivo do app que a prova e o trecho para procurar nele.\n'];
  for (const { pagina, fonte } of paginas) {
    partes.push(`## ${pagina.nome}\n\n| Onde | Frase | Prova |\n|---|---|---|`);
    for (const { onde, texto, provas: ids } of frasesDe(fonte)) {
      const arquivos = [...new Set(ids.map(id => `\`${provas[id][0]}\` (${id})`))].join('<br>') || 'pergunta, não promete nada';
      partes.push(`| ${onde} | ${naTabela(texto)} | ${arquivos} |`);
    }
    partes.push('');
  }
  return partes.join('\n');
}

function tabelaDeTrechos(provas) {
  const linhas = Object.entries(provas).sort(([a], [b]) => a.localeCompare(b))
    .map(([id, [arquivo, trecho]]) => `| ${id} | \`${arquivo}\` | ${trecho.replace(/\|/g, '\\|').replace(/`/g, '')} |`);
  return `# O trecho que prova cada fato\n\nFeito por \`montar.js\` a partir de \`fontes/provas.json\`. O teste falha se um trecho sumir do arquivo.\n\n| Prova | Arquivo | Trecho |\n|---|---|---|\n${linhas.join('\n')}\n`;
}

function paginaDoAnkiWeb(porId) {
  return `<!-- O corpo da página do AnkiWeb (campo “Description” do formulário de upload). PT e EN no mesmo corpo. -->\n<p><b>Português primeiro. English version below.</b></p>\n\n<h2>Português</h2>\n${descricaoDe(porId['ankiweb-pt'].pagina, porId['ankiweb-pt'].fonte)}\n`
    + `<h2>English</h2>\n${descricaoDe(porId['ankiweb-en'].pagina, porId['ankiweb-en'].fonte)}`;
}

function montar() {
  const provas = lerFonte('provas');
  const paginas = PAGINAS.map(pagina => ({ pagina, fonte: lerFonte(pagina.id) }));
  const porId = Object.fromEntries(paginas.map(item => [item.pagina.id, item]));
  const saidas = {};
  for (const { pagina, fonte } of paginas) {
    saidas[`${pagina.pasta}/titulo.txt`] = `${fonte.titulo[0]}\n`;
    saidas[`${pagina.pasta}/resumo.txt`] = `${fonte.resumo[0]}\n`;
    saidas[`${pagina.pasta}/descricao.${pagina.loja === 'loja' ? 'txt' : 'html'}`] = descricaoDe(pagina, fonte);
    saidas[`${pagina.pasta}/legendas.txt`] = `${fonte.legendas.map(([texto], i) => `${i + 1}. ${texto}`).join('\n')}\n`;
  }
  saidas['ankiweb/pagina.html'] = paginaDoAnkiWeb(porId);
  saidas['ankiweb/campos.json'] = `${JSON.stringify(lerFonte('ankiweb-campos'), null, 2)}\n`;
  for (const [loja, nome] of [['loja', 'Chrome Web Store'], ['ankiweb', 'AnkiWeb']]) {
    saidas[`provas-${loja}.md`] = `# A prova de cada frase: ${nome}\n\n${tabelaDeProvas(paginas.filter(({ pagina }) => pagina.loja === loja), provas)}`;
  }
  saidas['provas-trechos.md'] = tabelaDeTrechos(provas);
  saidas['antes-e-depois.html'] = montarPagina({
    paginas, antes: lerFonte('antes'), motivos: lerFonte('motivos'), limites: lerFonte('limites'), tituloDoAnkiWeb: lerFonte('ankiweb-campos').titulo,
  });
  return saidas;
}

function gravar() {
  for (const [arquivo, texto] of Object.entries(montar())) {
    const destino = path.join(__dirname, arquivo);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, texto);
  }
}

if (require.main === module) gravar();

module.exports = { montar };
