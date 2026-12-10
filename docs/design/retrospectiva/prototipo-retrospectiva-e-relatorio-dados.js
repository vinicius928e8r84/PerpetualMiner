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

