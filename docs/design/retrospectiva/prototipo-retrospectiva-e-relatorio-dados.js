'use strict';
/* ---------- dados de teste (inventados) ---------- */
const D = {
  ano: 2026,
  frases: 1284,
  idiomas: [['Inglês', 812], ['Russo', 391], ['Alemão', 81]],
  fontes: [['YouTube', 742], ['Netflix', 318], ['Foto de livro', 164], ['Outros sites', 60]],
  meses: [38, 52, 61, 74, 96, 88, 120, 143, 131, 167, 172, 142],
  nomesDosMeses: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  cartoes: 1106,
  anki: { maduro: 412, recente: 538, novo: 156 },
  tituloCampeao: { nome: 'Harbor Lights', tipo: 'série de teste', frases: 96 },
  melhorDia: { quando: '14 de novembro', frases: 31 },
  horaPreferida: '21h',
  diasAtivos: 142,
};
const SEMANA = {
  periodo: '30 nov a 6 dez',
  frases: 41, anterior: 32,
  dias: [['S', 6], ['T', 9], ['Q', 0], ['Q', 11], ['S', 8], ['S', 7], ['D', 0]],
  idiomas: [['Inglês', 26], ['Russo', 12], ['Alemão', 3]],
  cartoes: 36, semCartao: 5, custoDolar: '0,90', custoReal: '4,95',
};
const FRASES_DE_TESTE = [
  ['I <mark>couldn\'t help but</mark> wonder what she meant.', 'Inglês · YouTube'],
  ['Я <mark>давно</mark> хотел тебе это сказать.', 'Russo · Netflix'],
  ['Das habe ich mir <mark>anders vorgestellt</mark>.', 'Alemão · Foto de livro'],
];
const RESPOSTAS_FIXAS = {
  'Quanto minerei de russo este mês?': 'Em dezembro, até hoje: <b>19</b> Frases de russo, em <b>4</b> dias. Em novembro inteiro foram <b>61</b>.',
  'De onde vieram as Frases da semana?': '<b>24</b> do YouTube, <b>12</b> da Netflix e <b>5</b> de foto de livro.',
  'Qual foi meu melhor dia?': 'Quinta, 3 de dezembro: <b>11</b> Frases, todas de inglês, num vídeo só.',
};


const COTA_DE_DIAS_POR_MES = [5, 7, 8, 9, 11, 10, 13, 15, 13, 16, 25, 10];
const chaveDoDia = (dia) => `${dia.m}-${dia.d}`;
const DIAS_DA_MAIOR_SEQUENCIA = new Set(Array.from({ length: 23 }, (_, i) => `10-${i + 1}`));
const DIAS_COM_MINERACAO_CERTA = new Set([...DIAS_DA_MAIOR_SEQUENCIA, '0-3']);
const DIAS_SEM_MINERACAO = new Set(['0-1', '0-2', '9-31', '10-24']);
const MELHOR_DIA = '10-14';

function sorteadorFixo(semente) {
  let s = semente;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

function diasDoAno() {
  const sorte = sorteadorFixo(20261055);
  return D.meses.flatMap((_, m) => {
    const quantos = new Date(D.ano, m + 1, 0).getDate();
    return Array.from({ length: quantos }, (__, i) => ({ m, d: i + 1, nota: sorte(), brilho: sorte() }));
  });
}

function diasComMineracaoDoMes(diasDoMes, cota) {
  const certos = diasDoMes.filter((dia) => DIAS_COM_MINERACAO_CERTA.has(chaveDoDia(dia)));
  const livres = diasDoMes
    .filter((dia) => !DIAS_COM_MINERACAO_CERTA.has(chaveDoDia(dia)))
    .filter((dia) => !DIAS_SEM_MINERACAO.has(chaveDoDia(dia)))
    .sort((a, b) => b.nota - a.nota);
  return [...certos, ...livres.slice(0, cota - certos.length)];
}

function nivelDoDia(dia, minerou) {
  if (!minerou) return 0;
  if (chaveDoDia(dia) === MELHOR_DIA) return 4;
  const nivel = 1 + Math.floor(dia.brilho * 4);
  return DIAS_DA_MAIOR_SEQUENCIA.has(chaveDoDia(dia)) ? Math.max(2, nivel) : nivel;
}

function maiorSequencia(dias) {
  let maior = 0;
  let atual = 0;
  for (const dia of dias) {
    atual = dia.nivel ? atual + 1 : 0;
    maior = Math.max(maior, atual);
  }
  return maior;
}

function gerarAno() {
  const dias = diasDoAno();
  const comMineracao = new Set(COTA_DE_DIAS_POR_MES.flatMap((cota, m) => diasComMineracaoDoMes(dias.filter((dia) => dia.m === m), cota)));
  dias.forEach((dia) => { dia.nivel = nivelDoDia(dia, comMineracao.has(dia)); });
  return { dias, sequencia: maiorSequencia(dias) };
}
