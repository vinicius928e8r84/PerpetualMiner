#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { PAGINAS, lerFonte, descricaoDe, frasesDe } = require('./textos');
const { montar } = require('./montar');

const RAIZ = path.join(__dirname, '..', '..');
const ETIQUETAS_DO_ANKIWEB = new Set(['p', 'b', 'h2', 'ul', 'li', 'br', 'code', 'a']);
const letras = texto => [...texto].length;
const semEnderecos = texto => texto.replace(/<[^>]+>/g, '').replace(/https?:\/\/\S+/g, '');
const numerosDe = texto => semEnderecos(texto).match(/\d+(?:\.\d+)*/g) || [];

const lerDoRepositorio = arquivo => {
  const caminho = path.join(RAIZ, arquivo);
  return fs.existsSync(caminho) ? fs.readFileSync(caminho, 'utf8') : null;
};

function errosDosTrechos(provas, ler = lerDoRepositorio) {
  return Object.entries(provas).flatMap(([id, [arquivo, trecho]]) => {
    const texto = ler(arquivo);
    if (texto === null) return [`prova ${id}: ${arquivo} não existe mais`];
    return texto.includes(trecho) ? [] : [`prova ${id}: ${arquivo} não tem mais “${trecho}”; confira se a promessa ainda vale`];
  });
}

function errosDosLimites(pagina, fonte, limites) {
  const medidas = [
    ['titulo', fonte.titulo[0]], ['resumo', fonte.resumo[0]], ['descricao', descricaoDe(pagina, fonte)],
    ...fonte.legendas.map(([texto]) => ['legenda', texto]),
  ];
  return medidas.filter(([campo, texto]) => letras(texto) > limites[pagina.loja][campo].maximo)
    .map(([campo, texto]) => `${pagina.id}: ${campo} tem ${letras(texto)} letras e o limite é ${limites[pagina.loja][campo].maximo}`);
}

function errosDaFrase(id, { texto, provas: citadas }, provas) {
  const erros = citadas.filter(prova => !provas[prova]).map(prova => `${id}: “${texto}” cita a prova ${prova}, que não existe`);
  if (citadas.length === 0 && !texto.endsWith('?')) erros.push(`${id}: “${texto}” não tem prova`);
  const trechos = citadas.map(prova => provas[prova]?.[1] || '').join(' ');
  for (const numero of numerosDe(texto)) {
    if (!trechos.includes(numero)) erros.push(`${id}: o número ${numero} de “${texto}” não está na prova`);
  }
  return erros;
}

function errosDosProibidos(id, texto, proibidos) {
  return Object.entries(proibidos).flatMap(([motivo, padroes]) => padroes
    .map(padrao => new RegExp(padrao, 'i').exec(semEnderecos(texto)))
    .filter(Boolean)
    .map(achado => `${id}: “${achado[0]}” não pode aparecer (${motivo})`));
}

function errosDasEtiquetas(id, html) {
  const usadas = new Set([...html.matchAll(/<\/?([a-z0-9]+)/gi)].map(([, etiqueta]) => etiqueta.toLowerCase()));
  return [...usadas].filter(etiqueta => !ETIQUETAS_DO_ANKIWEB.has(etiqueta)).map(etiqueta => `${id}: <${etiqueta}> não é usada na página do AnkiWeb`);
}

function errosDaPagina(pagina, fonte, { provas, limites, proibidos }) {
  const frases = frasesDe(fonte);
  const descricao = descricaoDe(pagina, fonte);
  const tudo = [descricao, ...frases.filter(({ onde }) => onde !== 'descrição').map(({ texto }) => texto)].join('\n');
  return [
    ...errosDosLimites(pagina, fonte, limites),
    ...frases.flatMap(frase => errosDaFrase(pagina.id, frase, provas)),
    ...errosDosProibidos(pagina.id, tudo, proibidos),
    ...(pagina.loja === 'ankiweb' ? errosDasEtiquetas(pagina.id, descricao) : []),
  ];
}

function errosDosArquivos(saidas = montar()) {
  return Object.entries(saidas).filter(([arquivo, texto]) => {
    const caminho = path.join(__dirname, arquivo);
    return !fs.existsSync(caminho) || fs.readFileSync(caminho, 'utf8') !== texto;
  }).map(([arquivo]) => `${arquivo} não bate com as fontes: rode node divulgacao/lojas/montar.js`);
}

function conferir() {
  const regras = { provas: lerFonte('provas'), limites: lerFonte('limites'), proibidos: lerFonte('proibidos') };
  const campos = lerFonte('ankiweb-campos');
  return [
    ...errosDosTrechos(regras.provas),
    ...PAGINAS.flatMap(pagina => errosDaPagina(pagina, lerFonte(pagina.id), regras)),
    ...errosDosProibidos('ankiweb-campos', campos.titulo, regras.proibidos),
    ...(letras(campos.titulo) > regras.limites.ankiweb.titulo.maximo ? ['ankiweb-campos: título comprido demais'] : []),
    ...errosDosArquivos(),
  ];
}

if (require.main === module) {
  const erros = conferir();
  process.stdout.write(erros.length ? `${erros.join('\n')}\n` : 'Textos das lojas: tudo certo.\n');
  process.exitCode = erros.length ? 1 : 0;
}

module.exports = { conferir, errosDosTrechos, errosDaPagina };
