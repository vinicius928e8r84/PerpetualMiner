'use strict';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_DO_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DIAS_DA_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];

const D = {
  ano: 2026,
  ultimoDia: { mes: 11, dia: 13 },
  desde: 'Com dado desde 3 de janeiro de 2026 (Frases e Cartões).',
  termosNovos: 1497,
  diasAtivos: 142,
  primeiroDia: '3 de janeiro',
  idiomas: [['Inglês', 1012], ['Russo', 485]],
  titulos: [['Série de teste', 96], ['Canal de teste', 74], ['Сериал (teste)', 58], ['Filme de teste', 41]],
  comoMinerou: { escolhidas: 898, automatica: 386 },
  meses: [38, 52, 61, 74, 96, 88, 120, 143, 131, 167, 172, 142],
  mesesPorIdioma: [
    [29, 40, 46, 54, 68, 61, 82, 96, 86, 111, 111, 82],
    [9, 12, 15, 20, 28, 27, 38, 47, 45, 56, 61, 60],
  ],
  diasPorMes: [5, 7, 8, 9, 11, 10, 13, 15, 13, 15, 25, 11],
  cartoesPorMes: [33, 45, 53, 64, 83, 76, 103, 123, 113, 144, 148, 121],
  madurasPorMes: [29, 37, 41, 45, 51, 42, 48, 47, 33, 26, 13, 0],
  cartoes: 1106,
  anki: { maduro: 412, recente: 538, novo: 156 },
  doEstudo: { amadureceram: 287, diasDeEstudo: 201, revisoes: 18420 },
  melhorDia: { mes: 10, dia: 14, quando: '14 de novembro', frases: 31 },
  sequencia: { dias: 23, mes: 10, de: 1, ate: 23, quando: 'de 1 a 23 de novembro' },
};

const SEMANA = {
  periodo: '7 a 13 dez',
  frases: 41,
  anterior: 32,
  cartoes: 36,
  maduras: 412,
  dias: [4, 7, 0, 9, 6, 11, 4],
  diasAntes: [5, 3, 6, 0, 8, 4, 6],
  idiomas: [['Inglês', 28, 25, 301], ['Russo', 13, 11, 111]],
  titulos: [['Série de teste', 17], ['Canal de teste', 13], ['Сериал (teste)', 11]],
  nicho: { nome: 'tribunal e polícia', termos: 64, maduros: 41, exemplos: ['testify', 'alibi', 'plead guilty', 'warrant'], de: 'Série de teste' },
  sugestao: 'Mais um episódio de Série de teste: faltam 23 Termos de tribunal e polícia para amadurecer.',
};

const SEMANA_PARADA = {
  ...SEMANA,
  frases: 0,
  cartoes: 0,
  dias: [0, 0, 0, 0, 0, 0, 0],
  idiomas: [['Inglês', 0, 0, 301], ['Russo', 0, 0, 111]],
  titulos: [],
  sugestao: 'Um episódio curto de Série de teste já põe a semana em movimento de novo.',
};

const PERGUNTAS = [
  ['Seus números', [
    ['Em que dia eu mais minerei?', 'No sábado, 12 de dezembro: 11 Frases, quase todas de Série de teste. Na quarta você não minerou.'],
    ['Quanto falta para 500 palavras Maduras?', 'Faltam 88. No ritmo das últimas quatro semanas, cerca de 9 amadurecem por semana.'],
    ['O que mudou desde a semana passada?', 'Você minerou 9 Frases a mais e o russo passou de 8 para 13. Os Cartões acompanharam: 36 chegaram ao Anki.'],
  ]],
  ['A língua', [
    ['Qual a diferença entre testify e witness?', 'Witness é quem viu, e também o verbo presenciar. Testify é depor: contar o que viu diante do juiz. Toda testemunha que fala no tribunal testifies.'],
    ['Quando se usa plead guilty?', 'Quando o réu se declara culpado diante do juiz. O contrário é plead not guilty. O verbo é plead, e o passado mais comum hoje é pleaded.'],
  ]],
];

const FRASES_DE_TESTE = [
  { antes: 'The witness refused to ', termo: 'testify', depois: ' against him.', de: 'Série de teste · T1 E4', idioma: 'Inglês' },
  { antes: 'He had a solid ', termo: 'alibi', depois: ' for that night.', de: 'Série de teste · T1 E4', idioma: 'Inglês' },
  { antes: 'Суд вынес ', termo: 'приговор', depois: ' в пятницу.', de: 'Сериал (teste) · серия 2', idioma: 'Russo' },
];

function sorteadorFixo(semente) {
  let estado = semente;
  return () => {
    estado = (estado * 1664525 + 1013904223) % 4294967296;
    return estado / 4294967296;
  };
}

function embaralhar(lista, sorteio) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function repartir(total, partes, sorteio) {
  const pesos = Array.from({ length: partes }, () => 0.4 + sorteio());
  const soma = pesos.reduce((a, b) => a + b, 0);
  const cotas = pesos.map((peso) => Math.floor(total * peso / soma));
  const resto = total - cotas.reduce((a, b) => a + b, 0);
  for (let i = 0; i < resto; i++) cotas[i % partes]++;
  return cotas;
}

const sequenciaDe = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);

const DIAS_FIXOS = {
  0: (sorteio) => [3, ...embaralhar(sequenciaDe(4, 31), sorteio).slice(0, D.diasPorMes[0] - 1)],
  9: (sorteio) => embaralhar(sequenciaDe(1, 30), sorteio).slice(0, D.diasPorMes[9]),
  10: () => [...sequenciaDe(D.sequencia.de, D.sequencia.ate), 26, 29],
  11: (sorteio) => embaralhar(sequenciaDe(1, D.ultimoDia.dia), sorteio).slice(0, D.diasPorMes[11]),
};

function diasAtivosDoMes(m, sorteio) {
  const fixo = DIAS_FIXOS[m];
  const dias = fixo ? fixo(sorteio) : embaralhar(sequenciaDe(1, DIAS_DO_MES[m]), sorteio).slice(0, D.diasPorMes[m]);
  return dias.sort((a, b) => a - b);
}

function frasesDosDias(m, ativos, sorteio) {
  if (m !== D.melhorDia.mes) return repartir(D.meses[m], ativos.length, sorteio);
  const outras = repartir(D.meses[m] - D.melhorDia.frases, ativos.length - 1, sorteio);
  outras.splice(ativos.indexOf(D.melhorDia.dia), 0, D.melhorDia.frases);
  return outras;
}

function diasDoMes(m, sorteio) {
  const ativos = diasAtivosDoMes(m, sorteio);
  const frases = frasesDosDias(m, ativos, sorteio);
  const depoisDoFim = (d) => m === D.ultimoDia.mes && d > D.ultimoDia.dia;
  return sequenciaDe(1, DIAS_DO_MES[m]).map((d) => ({ m, d, n: frases[ativos.indexOf(d)] || 0, futuro: depoisDoFim(d) }));
}

function gerarAno() {
  const sorteio = sorteadorFixo(1055);
  const dias = MESES.flatMap((_, m) => diasDoMes(m, sorteio));
  return { dias, maior: Math.max(...dias.map((dia) => dia.n)) };
}

const ANO = gerarAno();
