'use strict';

const { compararVersoes } = require('./loja-decisao.js');

const PRAZO_EM_HORAS = 24;
const TITULO_DA_ISSUE = 'Publicação atrasada';
const ROTULO_DA_ISSUE = 'publicacao-atrasada';
const MS_DA_HORA = 3600 * 1000;

function decidirAnkiWeb({ naMain, noAnkiWeb, ensaio = false }) {
  if (ensaio) return { publicar: true, motivo: `ensaio: vai até a página de envio com a versão ${naMain}, sem enviar` };
  const ordem = compararVersoes(naMain, noAnkiWeb);
  if (ordem > 0) return { publicar: true, motivo: `a versão ${naMain} da main é maior que a ${noAnkiWeb} que o AnkiWeb serve` };
  if (ordem === 0) return { publicar: false, igual: true, motivo: `o AnkiWeb já serve a versão ${noAnkiWeb}, a da main` };
  return { publicar: false, motivo: `o AnkiWeb serve a versão ${noAnkiWeb}, maior que a ${naMain} da main: nada a enviar` };
}

const emDia = (nome, detalhe) => ({ nome, estado: 'em-dia', detalhe });
const pendente = (nome, detalhe, desde, aFazer) => ({ nome, estado: 'pendente', detalhe, desde, aFazer });
const desconhecido = (nome, detalhe, aFazer) => ({ nome, estado: 'desconhecido', detalhe, aFazer });

function avaliar(item, agora) {
  if (item.estado !== 'pendente') return { ...item, atrasado: false };
  const horas = (agora - item.desde) / MS_DA_HORA;
  return { ...item, horas, atrasado: horas > PRAZO_EM_HORAS };
}

function avaliarTodos(itens, agora) {
  const avaliados = itens.map(item => avaliar(item, agora));
  const atrasados = avaliados.filter(item => item.atrasado);
  const desconhecidos = avaliados.filter(item => item.estado === 'desconhecido');
  return { avaliados, atrasados, desconhecidos, passou: atrasados.length === 0 && desconhecidos.length === 0 };
}

const horasEmTexto = horas => `${Math.floor(horas)} h`;

function linhaDoItem(item) {
  if (item.estado === 'em-dia') return `- ${item.nome}: em dia (${item.detalhe})`;
  if (item.estado === 'desconhecido') return `- ${item.nome}: não deu para conferir (${item.detalhe})`;
  const situacao = item.atrasado ? `ATRASADO há ${horasEmTexto(item.horas)}` : `pendente há ${horasEmTexto(item.horas)}, ainda dentro das ${PRAZO_EM_HORAS} h`;
  return `- ${item.nome}: ${situacao} (${item.detalhe})`;
}

function textoDoResumo(avaliados) {
  return avaliados.map(linhaDoItem).join('\n');
}

function corpoDaIssue({ avaliados, atrasados, desconhecidos }, url) {
  const aFazer = [...atrasados, ...desconhecidos].map(item => `- ${item.nome}: ${item.aFazer}`);
  return [
    `Algo na main espera há mais de ${PRAZO_EM_HORAS} horas para chegar a quem usa, ou o check diário não conseguiu conferir. Esta issue é atualizada a cada execução e fechada quando tudo estiver em dia.`,
    '',
    textoDoResumo(avaliados),
    '',
    'O que falta fazer:',
    ...aFazer,
    '',
    `Execução: ${url}`,
  ].join('\n');
}

module.exports = { PRAZO_EM_HORAS, TITULO_DA_ISSUE, ROTULO_DA_ISSUE, decidirAnkiWeb, emDia, pendente, desconhecido, avaliarTodos, textoDoResumo, corpoDaIssue };
