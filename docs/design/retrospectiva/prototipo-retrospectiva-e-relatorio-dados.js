'use strict';
/* ---------- dados de teste (inventados) ---------- */
const D = {
  ano: 2026,
  frases: 1284,
  termosNovos: 1497,
  idiomas: [['Inglês', 866, 1012], ['Russo', 418, 485]],
  titulos: [['Série de teste', 96], ['Canal de teste', 74], ['Сериал (teste)', 58], ['Filme de teste', 41]],
  comoMinerou: { escolhidas: 898, automatica: 386 },
  meses: [38, 52, 61, 74, 96, 88, 120, 143, 131, 167, 172, 142],
  nomesDosMeses: ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
  cartoes: 1106,
  anki: { maduro: 412, recente: 538, novo: 156 },
  doEstudo: { amadureceram: 287, diasDeEstudo: 201, revisoes: 18420 },
  melhorDia: { quando: '14 de novembro', frases: 31 },
  diasAtivos: 142,
  desde: 'Com dado desde 3 de janeiro de 2026 (Frases e Cartões).',
};
const MES = {
  nome: 'Novembro', indice: 10, frases: 172, anterior: 167, termosNovos: 203, cartoes: 151, diasAtivos: 25,
  titulo: ['Série de teste', 38], comoMinerou: { escolhidas: 121, automatica: 51 },
  amadureceram: 44, diasDeEstudo: 24, revisoes: 1930, desde: 'Com dado desde 1º de novembro (mês inteiro).',
};
const MARCOS = [
  { nome: '100 Frases', numero: 100, rotulo: 'Frases', quando: '14 de março de 2026', titulo: 'Sua 100ª Frase',
    texto: 'Levou 71 dias desde a primeira, em 3 de janeiro.',
    numeros: [[118, 'Termos novos'], [64, 'Cartões no Anki'], [9, 'dias seguidos']] },
  { nome: '1.000 Frases', numero: 1000, rotulo: 'Frases', quando: '9 de novembro de 2026', titulo: 'Sua 1.000ª Frase',
    texto: 'As primeiras 500 levaram 206 dias. As últimas 500, só 105.',
    numeros: [[1168, 'Termos novos'], [912, 'Cartões no Anki'], [367, 'palavras Maduras']] },
  { nome: '500 palavras Maduras', numero: 500, rotulo: 'palavras Maduras', quando: '2 de fevereiro de 2027', titulo: '500 palavras que ficaram',
    texto: 'Maduro é o Cartão que você lembra por 21 dias ou mais. Agora são 500.',
    numeros: [[1214, 'Cartões no Anki'], [1655, 'Termos novos'], [246, 'dias de estudo']], pedeRevisoes: true },
  { nome: '1 ano de uso', numero: 1, rotulo: 'ano minerando', quando: '3 de janeiro de 2027', titulo: 'Um ano desde a sua primeira Frase',
    texto: 'Foi em 3 de janeiro de 2026, num episódio de Série de teste.',
    numeros: [[1530, 'Termos novos'], [1131, 'Cartões no Anki'], [431, 'palavras Maduras']] },
];
const SEMANA = {
  periodo: '30 nov a 6 dez',
  frases: 41, anterior: 32, cartoes: 36, maduras: 412,
  idiomas: [['Inglês', 28, 25, 301], ['Russo', 13, 11, 111]],
  titulos: [['Série de teste', 18], ['Canal de teste', 11], ['Сериал (teste)', 8]],
  nicho: { nome: 'tribunal e polícia', termos: 64, maduros: 41, exemplos: ['testify', 'alibi', 'plead guilty', 'warrant'], de: 'Série de teste' },
  sugestao: 'mais um episódio de Série de teste. Foi de onde mais saíram Frases nesta semana (18 das 41).',
};
const SEMANA_PARADA = {
  ...SEMANA, frases: 0, cartoes: 0, titulos: [],
  idiomas: [['Inglês', 0, 0, 301], ['Russo', 0, 0, 111]],
  sugestao: 'voltar a Série de teste. Na semana passada saíram dela 14 Frases.',
};
const FRASES_DE_TESTE = [
  ['I <mark>couldn\'t help but</mark> wonder what she meant.', 'Inglês · YouTube'],
  ['Я <mark>давно</mark> хотел тебе это сказать.', 'Russo · Netflix'],
  ['She <mark>ended up</mark> staying for the whole week.', 'Inglês · Netflix'],
];
const SELO_DAS_REVISOES = '<span class="selo-dado" title="Hoje nada lê as revisões do Anki (pesquisa #1048); as respostas Q1 e Q5 do #1054 pedem que a Conexão passe a ler.">pede ler as revisões do Anki</span>';
const SELO_DO_ASSUNTO = '<span class="selo-dado" title="Hoje os Termos não têm assunto. A IA do PerpetualMiner juntaria os Termos por assunto; quantos estão Maduros o Anki já diz.">pede a IA juntar os Termos por assunto</span>';
const PERGUNTAS = [
  ['Sobre os seus números', [
    ['Quanto minerei de russo este mês?', 'Em dezembro, até hoje: <b>19</b> Frases de russo, em <b>4</b> dias. Em novembro inteiro foram <b>61</b>.'],
    ['Quanto custou a semana?', '<b>US$ 0,90</b> (<b>R$ 5,12</b>) pelos <b>36</b> Cartões.'],
    ['Onde estou travando?', `Nas palavras que você mais erra no Anki: <b>though</b> (errou 7 de 9 revisões), <b>вообще</b> (5 de 8) e <b>get away with</b> (4 de 6). ${SELO_DAS_REVISOES}`],
    ['O que é o meu nicho?', `É o assunto em que você mais entende palavras. Juntei os seus Termos por assunto e olhei quantos já estão Maduros no Anki: em <b>tribunal e polícia</b> são <b>41</b> de <b>64</b>, quase todos de Série de teste. ${SELO_DO_ASSUNTO}`],
    ['Quanto desta série eu já entendo?', 'Ainda não sei. Para isso eu precisaria da legenda inteira da série, que hoje não é guardada. O que eu sei: você minerou <b>96</b> Frases dela.'],
  ]],
  ['Sobre a língua', [
    ['O que quer dizer “couldn’t help but”?', 'É “não consegui deixar de”. <b>can’t help but</b> + verbo diz que a pessoa faz a coisa sem conseguir evitar. Na sua Frase, “I couldn’t help but wonder what she meant” é “Não consegui deixar de me perguntar o que ela quis dizer”.'],
    ['Quando uso «давно» e quando «долго»?', '<b>давно</b> diz há quanto tempo: começou lá atrás e vale até agora. Na sua Frase, “Я давно хотел тебе это сказать” é “Faz tempo que eu queria te dizer isso”. <b>долго</b> diz quanto durou: “Я долго ждал” é “Esperei muito tempo”.'],
  ]],
];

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
