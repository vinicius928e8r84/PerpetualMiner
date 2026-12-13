'use strict';

const { compararVersoes } = require('./loja-decisao.js');

const PRAZO_EM_HORAS = 24;
const TITULO_DA_ISSUE = 'Publicação atrasada';
const ROTULO_DA_ISSUE = 'publicacao-atrasada';
const MS_DA_HORA = 3600 * 1000;

function decidirAnkiWeb({ naMain, noAnkiWeb, ensaio = false, camposDiferentes = [] }) {
  if (ensaio) return { publicar: true, motivo: `ensaio: vai até a página de envio com a versão ${naMain}, sem enviar` };
  const ordem = compararVersoes(naMain, noAnkiWeb);
  if (ordem > 0) return { publicar: true, motivo: `a versão ${naMain} da main é maior que a ${noAnkiWeb} que o AnkiWeb serve` };
  if (ordem === 0 && camposDiferentes.length) return { publicar: true, soTexto: true, motivo: `o AnkiWeb já serve a versão ${noAnkiWeb}, mas a página tem texto diferente do repositório (${camposDiferentes.join(', ')}); o envio reescreve os campos` };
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

const quandoEmTexto = milissegundos => `${new Date(milissegundos).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
const FALHAS = ['failure', 'timed_out', 'startup_failure'];
const CONCLUSOES = { success: 'terminou sem erro', failure: 'falhou', timed_out: 'estourou o tempo', cancelled: 'foi cancelada', skipped: 'foi pulada', startup_failure: 'nem chegou a começar' };

function resumirExecucoes(execucoes, desde) {
  const concluidas = execucoes
    .filter(execucao => execucao.status === 'completed' && execucao.event !== 'pull_request')
    .map(execucao => ({ ...execucao, quando: Date.parse(execucao.createdAt) }))
    .sort((a, b) => b.quando - a.quando);
  const ultimaQueFalhou = concluidas.find(execucao => FALHAS.includes(execucao.conclusion) && (desde === undefined || execucao.quando >= desde)) ?? null;
  return { ultima: concluidas[0] ?? null, ultimaQueFalhou };
}

const execucaoEmTexto = execucao => `${CONCLUSOES[execucao.conclusion] ?? execucao.conclusion} em ${quandoEmTexto(execucao.quando)}: ${execucao.url}`;

function linhasDaExecucao(item) {
  if (!item.execucao) return [];
  if (item.execucao.erro) return [`- Execuções do workflow: não consegui ler (${item.execucao.erro})`];
  const { ultima, ultimaQueFalhou } = item.execucao;
  if (!ultima) return ['- Execuções do workflow: nenhuma na main'];
  const linhas = [`- Última execução do workflow: ${execucaoEmTexto(ultima)}`];
  if (ultimaQueFalhou && ultimaQueFalhou.url !== ultima.url) linhas.push(`- Última que falhou desde então: ${execucaoEmTexto(ultimaQueFalhou)}`);
  return linhas;
}

function secaoDoItem(item) {
  if (item.estado === 'desconhecido') {
    return [`## ${item.nome}: não deu para conferir`, `- O que aconteceu: ${item.detalhe}`, ...linhasDaExecucao(item), `- Para conferir de novo: \`${item.conferirDeNovo}\``, `- O que olhar: ${item.aFazer}`];
  }
  return [
    `## ${item.nome}: ATRASADO há ${horasEmTexto(item.horas)}`,
    `- O que está atrás: ${item.detalhe}`,
    `- Desde: ${quandoEmTexto(item.desde)}`,
    ...linhasDaExecucao(item),
    `- Para refazer: ${item.refazer}`,
    `- O que olhar: ${item.aFazer}`,
  ];
}

function corpoDaIssue({ avaliados, atrasados, desconhecidos }, url) {
  const secoes = [...atrasados, ...desconhecidos].map(secaoDoItem);
  return [
    `Algo na main espera há mais de ${PRAZO_EM_HORAS} horas para chegar a quem usa, ou o check não conseguiu conferir. O check roda todo dia e depois de cada publicação; esta issue é atualizada a cada execução e fechada sozinha quando tudo estiver em dia.`,
    '',
    textoDoResumo(avaliados),
    '',
    ...secoes.flatMap(secao => [...secao, '']),
    `Execução do check: ${url}`,
  ].join('\n');
}

module.exports = { PRAZO_EM_HORAS, TITULO_DA_ISSUE, ROTULO_DA_ISSUE, decidirAnkiWeb, emDia, pendente, desconhecido, avaliarTodos, textoDoResumo, corpoDaIssue, resumirExecucoes, quandoEmTexto };
