/* Datas, contas, marcos e períodos. Os dados vêm de `ANO`, em dados-1.js a dados-5.js. */
const Ano = (() => {
  'use strict';

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
    'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];

  /* A partir de que valor o quadradinho sobe para os níveis 2, 3 e 4. */
  const CORTES = { frases: [2, 3, 4], revisados: [35, 55, 75] };

  const $ = id => document.getElementById(id);
  const compacto = matchMedia('(max-width: 999px), (pointer: coarse) and (max-width: 1399px)');

  const el = (tag, atributos = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(atributos)) if (v !== null) e.setAttribute(k, v);
    e.append(...filhos);
    return e;
  };


  /* ---------- Datas: cada dia é um número inteiro, em UTC. O seguinte é sempre n + 1. ---------- */

  const DIA = 864e5;
  const deTexto = s => Date.parse(s + 'T00:00:00Z') / DIA;
  const data = n => new Date(n * DIA);
  const mesDe = n => data(n).getUTCMonth();
  const numeroNoMes = n => data(n).getUTCDate();
  const naSemana = n => (n + 3) % 7; // 0 = segunda

  const ordinal = n => numeroNoMes(n) === 1 ? '1º' : numeroNoMes(n);
  const dataPorExtenso = n => `${SEMANA[naSemana(n)]}, ${ordinal(n)} de ${MESES[mesDe(n)]}`;
  const dataTitulo = n => dataPorExtenso(n).replace('-feira', '');
  const dataCurta = n => `${SEMANA[naSemana(n)].slice(0, 3)}, ${ordinal(n)} ${MESES[mesDe(n)].slice(0, 3)}`;

  const formatar = v => v.toLocaleString('pt-BR');
  const contar = (v, um, varios) => `${formatar(v)} ${v === 1 ? um : varios}`;


  /* ---------- Dados ---------- */

  const hoje = deTexto(ANO.hoje);
  const ano = data(hoje).getUTCFullYear();
  const primeiro = deTexto(`${ano}-01-01`);
  const ultimo = deTexto(`${ano}-12-31`);
  const desde = Math.max(deTexto(ANO.desde), primeiro);
  const segundaInicial = primeiro - naSemana(primeiro);
  const colunaDe = n => Math.floor((n - segundaInicial) / 7);
  const abre = n => n >= desde && n <= hoje;

  const NADA = { frases: [], revisados: 0 };
  const registro = n => ANO.dias[data(n).toISOString().slice(0, 10)] || NADA;
  const nivel = (v, cortes) => v ? 1 + cortes.filter(c => v >= c).length : 0;
  const niveis = n => {
    const { frases, revisados } = registro(n);
    return { m: nivel(frases.length, CORTES.frases), a: nivel(revisados, CORTES.revisados) };
  };

  const somar = (de, ate) => {
    const t = { frases: 0, revisados: 0 };
    for (let n = Math.max(de, desde); n <= Math.min(ate, hoje); n++) {
      t.frases += registro(n).frases.length;
      t.revisados += registro(n).revisados;
    }
    return t;
  };

  const resumo = n => {
    const { frases, revisados } = registro(n);
    const f = contar(frases.length, 'Frase minerada', 'Frases mineradas');
    const r = contar(revisados, 'Cartão revisado', 'Cartões revisados');
    if (!frases.length && !revisados) return 'nada registrado';
    if (!frases.length) return `só revisão, ${r}`;
    return revisados ? `${f}, ${r}` : f;
  };

  const meses = MESES.map((nome, i) => {
    const de = Date.UTC(ano, i, 1) / DIA;
    const ate = Date.UTC(ano, i + 1, 0) / DIA;
    /* semanas que começam neste mês: o nome dele fica no meio delas */
    const colunas = [i ? Math.ceil((de - segundaInicial) / 7) : 0, Math.ceil((ate + 1 - segundaInicial) / 7)];
    return { nome, de, ate, colunas, total: somar(de, ate) };
  });
  const totalDoAno = somar(primeiro, ultimo);


  /* ---------- Marcos: o dia em que a soma chega ao alvo sai dos próprios dados ---------- */

  const diaEmQueChegou = (alvo, medida) => {
    let soma = 0;
    for (let n = desde; n <= hoje; n++) {
      const { frases, revisados } = registro(n);
      soma += medida === 'frases' ? frases.length : revisados;
      if (soma >= alvo) return n;
    }
    return null;
  };

  const umAno = deTexto(ANO.desde.replace(/^\d+/, a => Number(a) + 1));
  const marcos = [
    { numero: '100', nome: 'Frases mineradas', dia: diaEmQueChegou(100, 'frases') },
    { numero: '10.000', nome: 'Cartões revisados', dia: diaEmQueChegou(10000, 'revisados') },
    { numero: '250', nome: 'Frases mineradas', dia: diaEmQueChegou(250, 'frases') },
    { numero: '1', nome: 'ano de PerpetualMiner', dia: null, quando: umAno },
  ];
  const marcoDoDia = n => marcos.find(m => m.dia === n);


  /* ---------- Períodos ---------- */

  const NOMES = { semana: 'semana', mes: 'mês', ano: 'ano' };

  function periodo(tipo, n) {
    if (tipo === 'dia') return { de: n, ate: n };
    if (tipo === 'semana') return { de: n - naSemana(n), ate: n - naSemana(n) + 6 };
    if (tipo === 'mes') return meses[mesDe(n)];
    return { de: primeiro, ate: ultimo };
  }

  function titulo(tipo, n) {
    const { de, ate } = periodo(tipo, n);
    if (tipo === 'dia') return dataTitulo(n);
    if (tipo === 'mes') return `${MESES[mesDe(n)]} de ${ano}`;
    if (tipo === 'ano') return String(ano);
    const mesDoComeco = mesDe(de) === mesDe(ate) ? '' : ` de ${MESES[mesDe(de)]}`;
    return `${ordinal(de)}${mesDoComeco} a ${ordinal(ate)} de ${MESES[mesDe(ate)]}`;
  }

  /* O dia para onde a seta leva, ou null na ponta. */
  function vizinho(tipo, n, passo) {
    const { de, ate } = periodo(tipo, n);
    if (passo < 0 ? de - 1 < desde : ate + 1 > hoje) return null;
    if (tipo === 'semana') return Math.min(hoje, Math.max(desde, n + 7 * passo));
    return passo < 0 ? de - 1 : ate + 1;
  }

  const diasDe = ({ de, ate }) => {
    const dias = [];
    for (let n = Math.max(de, desde); n <= Math.min(ate, hoje); n++) dias.push(n);
    return dias;
  };

  return {
    MESES, SEMANA, NOMES, $, el, compacto, data, mesDe, numeroNoMes, naSemana, ordinal, dataPorExtenso, dataTitulo, dataCurta,
    formatar, contar, hoje, ano, primeiro, ultimo, desde, colunaDe, abre, registro, niveis, somar, resumo, meses, totalDoAno,
    marcos, marcoDoDia, periodo, titulo, vizinho, diasDe,
  };
})();
