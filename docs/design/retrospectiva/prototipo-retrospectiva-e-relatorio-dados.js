'use strict';
/* ---------- dados de teste (inventados) ---------- */
const D = {
  ano: 2026,
  frases: 1284,
  termosNovos: 1497,
  idiomas: [['Inglês', 866], ['Russo', 418]],
  titulos: [['Série de teste', 96], ['Canal de teste', 74], ['Сериал (teste)', 58], ['Filme de teste', 41]],
  meses: [38, 52, 61, 74, 96, 88, 120, 143, 131, 167, 172, 142],
  nomesDosMeses: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  cartoes: 1106,
  anki: { maduro: 412, recente: 538, novo: 156 },
  doEstudo: { amadureceram: 287, diasDeEstudo: 201 },
  melhorDia: { quando: '14 de novembro', frases: 31 },
  diasAtivos: 142,
  desde: 'Com dado desde 3 de janeiro de 2026 (Frases e Cartões).',
};
const MES = {
  nome: 'Novembro', indice: 10, frases: 172, anterior: 167, termosNovos: 203, cartoes: 151, diasAtivos: 25,
  titulo: ['Série de teste', 38], amadureceram: 44, desde: 'Com dado desde 1º de novembro (mês inteiro).',
};
const SEMANA = {
  periodo: '30 nov a 6 dez',
  frases: 41, anterior: 32, cartoes: 36, maduras: 412,
  idiomas: [['Inglês', 28, 25, 301], ['Russo', 13, 11, 111]],
  sugestao: 'mais um episódio de Série de teste. Foi de onde mais saíram Frases nesta semana (18 das 41).',
};
const FRASES_DE_TESTE = [
  ['I <mark>couldn\'t help but</mark> wonder what she meant.', 'Inglês · YouTube'],
  ['Я <mark>давно</mark> хотел тебе это сказать.', 'Russo · Netflix'],
  ['She <mark>ended up</mark> staying for the whole week.', 'Inglês · Netflix'],
];
const SELO_DAS_REVISOES = '<span class="selo-dado" title="Hoje nada lê as revisões do Anki (pesquisa #1048); a ★ da Q8 do #1054 é a Conexão passar a ler.">pede ler as revisões do Anki</span>';
const RESPOSTAS_FIXAS = {
  'Quanto minerei de russo este mês?': 'Em dezembro, até hoje: <b>19</b> Frases de russo, em <b>4</b> dias. Em novembro inteiro foram <b>61</b>.',
  'Quanto custou a semana?': '<b>US$ 0,90</b> (<b>R$ 4,95</b>) pelos <b>36</b> Cartões.',
  'Onde estou travando?': `Nas palavras que você mais erra no Anki: <b>though</b> (errou 7 de 9 revisões), <b>вообще</b> (5 de 8) e <b>get away with</b> (4 de 6). ${SELO_DAS_REVISOES}`,
  'Quanto desta série eu já entendo?': 'Ainda não sei. Para isso eu precisaria da legenda inteira da série, que hoje não é guardada. O que eu sei: você minerou <b>96</b> Frases dela.',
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
