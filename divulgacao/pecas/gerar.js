#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { problemasDaFicha, problemasDoProduto, problemasDasPecas } = require('./conferir');
const { fazerPost } = require('./modelos/post');
const { fazerShort } = require('./modelos/short');
const { fazerPagina } = require('./modelos/pagina');
const { fazerIndice } = require('./modelos/indice');

const RAIZ = path.resolve(__dirname, '../..');
const FICHAS = path.join(__dirname, 'fichas');
const PRONTAS = path.join(__dirname, 'prontas');
const PRODUTO = path.join(__dirname, 'produto.json');

const USO = `uso: node divulgacao/pecas/gerar.js [ficha.json]

  sem ficha     refaz as peças de todas as fichas de divulgacao/pecas/fichas/ e o índice
  ficha.json    faz as três peças dessa ficha (que precisa estar em fichas/) e refaz o índice
  --pagina-unica destino.html
                não refaz nada: grava em destino.html o índice com as páginas dentro, para mandar a alguém
  --conferir    não grava: sai com 1 se uma ficha tem erro ou se as peças prontas estão velhas
  --ajuda       esta ajuda`;

class FichaRecusada extends Error {}

function recusarSe(problemas, dono) {
  if (problemas.length) throw new FichaRecusada([`${dono}: recusada`, ...problemas.map(problema => `  - ${problema}`)].join('\n'));
}

function lerJson(caminho) {
  try {
    return JSON.parse(fs.readFileSync(caminho, 'utf8'));
  } catch (erro) {
    throw new FichaRecusada(`${path.basename(caminho)}: não deu para ler (${erro.message})`);
  }
}

function fazerPecas(ficha, produto, raiz = RAIZ) {
  recusarSe(problemasDaFicha(ficha, raiz), ficha.slug || 'ficha');
  const pecas = { ficha, post: fazerPost(ficha, produto), short: fazerShort(ficha, produto), pagina: fazerPagina(ficha, produto, raiz) };
  recusarSe(problemasDasPecas(pecas), ficha.slug);
  return pecas;
}

const arquivosDasPecas = ({ ficha, post, short, pagina }) => ({
  [`${ficha.slug}/post.txt`]: `${post.texto}\n`,
  [`${ficha.slug}/short.md`]: short.texto,
  [`${ficha.slug}/pagina.html`]: pagina,
});

const lugarNoIndice = ({ ficha }) => ficha.ordem ?? 999;

function lerFichas() {
  return fs.readdirSync(FICHAS).filter(nome => nome.endsWith('.json')).sort()
    .map(nome => ({ nome, ficha: lerJson(path.join(FICHAS, nome)) }))
    .sort((uma, outra) => lugarNoIndice(uma) - lugarNoIndice(outra));
}

function conferirNomes(fichas) {
  recusarSe(fichas.filter(({ nome, ficha }) => nome !== `${ficha.slug}.json`)
    .map(({ nome, ficha }) => `${nome} tem o slug "${ficha.slug}"; o nome do arquivo e o slug são iguais`), 'fichas');
}

function fazerTodas(fichas, produto) {
  const recusas = [];
  const conjuntos = fichas.map(({ ficha }) => {
    try {
      return fazerPecas(ficha, produto);
    } catch (erro) {
      if (!(erro instanceof FichaRecusada)) throw erro;
      return recusas.push(erro.message);
    }
  });
  if (recusas.length) throw new FichaRecusada(recusas.join('\n'));
  return conjuntos;
}

function fazerTudo() {
  const produto = lerJson(PRODUTO);
  recusarSe(problemasDoProduto(produto, RAIZ), 'produto.json');
  const fichas = lerFichas();
  conferirNomes(fichas);
  const conjuntos = fazerTodas(fichas, produto);
  const arquivos = Object.assign({}, ...conjuntos.map(arquivosDasPecas), { 'index.html': fazerIndice(conjuntos, produto, RAIZ) });
  return { produto, conjuntos, arquivos };
}

function gravar(arquivos) {
  for (const [nome, texto] of Object.entries(arquivos)) {
    const destino = path.join(PRONTAS, nome);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, texto);
  }
}

function velhos(arquivos) {
  return Object.keys(arquivos).filter(nome => {
    const caminho = path.join(PRONTAS, nome);
    return !fs.existsSync(caminho) || fs.readFileSync(caminho, 'utf8') !== arquivos[nome];
  });
}

const resumo = ({ ficha, post, short }) => `${ficha.slug}: post com ${post.letras} letras, Short de ${short.segundos} s, página pronta`;

function soDaFicha(caminho, { conjuntos, arquivos }) {
  const slug = path.basename(caminho, '.json');
  const conjunto = conjuntos.find(({ ficha }) => ficha.slug === slug);
  if (path.dirname(path.resolve(caminho)) !== FICHAS || !conjunto) throw new FichaRecusada(`${caminho}: ponha a ficha em ${path.relative(RAIZ, FICHAS)}/`);
  return { conjuntos: [conjunto], arquivos: { ...arquivosDasPecas(conjunto), 'index.html': arquivos['index.html'] } };
}

function conferirProntas(arquivos) {
  const atrasados = velhos(arquivos);
  recusarSe(atrasados.map(nome => `${nome} não bate com a ficha; rode node divulgacao/pecas/gerar.js`), 'prontas');
  return 'As fichas têm prova e as peças prontas estão em dia.';
}

function gravarPaginaUnica(destino, { conjuntos, produto }) {
  if (!destino) throw new FichaRecusada('--pagina-unica pede o arquivo de destino');
  fs.writeFileSync(destino, fazerIndice(conjuntos, produto, RAIZ, { embutir: true }));
  return `Página única pronta: ${destino}`;
}

function executar(argumentos) {
  if (argumentos.includes('--ajuda')) return USO;
  const tudo = fazerTudo();
  if (argumentos.includes('--conferir')) return conferirProntas(tudo.arquivos);
  if (argumentos[0] === '--pagina-unica') return gravarPaginaUnica(argumentos[1], tudo);
  const { conjuntos, arquivos } = argumentos.length ? soDaFicha(argumentos[0], tudo) : tudo;
  gravar(arquivos);
  return [...conjuntos.map(resumo), `Veja lado a lado: ${path.relative(process.cwd(), path.join(PRONTAS, 'index.html'))}`].join('\n');
}

if (require.main === module) {
  try {
    process.stdout.write(`${executar(process.argv.slice(2))}\n`);
  } catch (erro) {
    if (!(erro instanceof FichaRecusada)) throw erro;
    process.stderr.write(`${erro.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { FichaRecusada, fazerPecas, fazerTudo, velhos };
