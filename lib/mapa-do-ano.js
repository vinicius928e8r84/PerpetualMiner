'use strict';

(function (raiz) {
  const DIA_EM_MS = 24 * 60 * 60 * 1000;
  const DIAS_DA_SEMANA = 7;
  const MESES_DO_ANO = 12;
  const FRASES_DE_CADA_NIVEL = [1, 4, 8, 14];

  const escrito = data => new Date(data).toISOString().slice(0, 10);
  const somarDias = (dia, quantos) => escrito(Date.parse(dia) + quantos * DIA_EM_MS);
  const primeiroDe = (ano, mes) => escrito(Date.UTC(ano, mes, 1));
  const ultimoDe = (ano, mes) => escrito(Date.UTC(ano, mes + 1, 0));
  const anoDe = dia => Number(dia.slice(0, 4));
  const segundaFeiraDe = dia => somarDias(dia, -((new Date(dia).getUTCDay() + DIAS_DA_SEMANA - 1) % DIAS_DA_SEMANA));
  const oMenor = dias => dias.reduce((menor, dia) => (dia < menor ? dia : menor));
  const nivelDe = total => FRASES_DE_CADA_NIVEL.filter(corte => total >= corte).length;

  function diasEntre(inicio, fim) {
    const dias = [];
    for (let dia = inicio; dia <= fim; dia = somarDias(dia, 1)) dias.push(dia);
    return dias;
  }

  function comparar(periodo, anterior, hoje) {
    if (!anterior) return { caso: 'primeiro', diferenca: 0 };
    const diferenca = periodo.total - anterior.total;
    if (diferenca === 0) return { caso: 'igual', diferenca };
    if (diferenca > 0) return { caso: 'mais', diferenca };
    return { caso: periodo.fim >= hoje ? 'emAndamento' : 'menos', diferenca: -diferenca };
  }

  function desenharOAno(numero, { periodos, hoje, escolhido }) {
    const totais = new Map(periodos.dia.serie.map(({ inicio, total }) => [inicio, total]));
    const ultimoDia = ultimoDe(numero, MESES_DO_ANO - 1);
    const estaEscolhido = (tipo, inicio) => escolhido.tipo === tipo && escolhido.inicio === inicio;

    function desenharODia(dia) {
      const total = totais.get(dia) ?? 0;
      return { dia, total, nivel: nivelDe(total), futuro: dia > hoje, foraDoAno: anoDe(dia) !== numero };
    }

    function desenharOPeriodo(tipo, inicio, fim) {
      const contado = periodos[tipo].serie.find(periodo => periodo.inicio === inicio);
      return {
        inicio, fim,
        total: contado?.total ?? 0,
        disponivel: Boolean(contado),
        escolhido: estaEscolhido(tipo, inicio),
        escolha: { tipo, dia: oMenor([fim, hoje, ultimoDia]) },
        dias: diasEntre(inicio, fim).map(desenharODia),
      };
    }

    const semanas = [];
    for (let inicio = segundaFeiraDe(primeiroDe(numero, 0)); inicio <= ultimoDia; inicio = somarDias(inicio, DIAS_DA_SEMANA)) {
      semanas.push(desenharOPeriodo('semana', inicio, somarDias(inicio, DIAS_DA_SEMANA - 1)));
    }
    const meses = Array.from({ length: MESES_DO_ANO }, (_, mes) => (
      { numero: mes, ...desenharOPeriodo('mes', primeiroDe(numero, mes), ultimoDe(numero, mes)) }));
    const total = periodos.ano.serie.find(ano => anoDe(ano.inicio) === numero).total;
    return { numero, total, semanas, meses };
  }

  function montar(contas, { tipo, dia = null }) {
    if (!contas?.periodos) return null;
    const { periodos } = contas;
    const hoje = periodos.dia.atual.fim;
    const { serie } = periodos[tipo];
    const escolhido = dia ?? hoje;
    const achado = serie.findIndex(({ inicio, fim }) => inicio <= escolhido && escolhido <= fim);
    const posicao = achado < 0 ? serie.length - 1 : achado;
    const periodo = serie[posicao];
    const diaDoMapa = achado < 0 ? hoje : escolhido;
    const irPara = vizinho => (vizinho ? { tipo, dia: oMenor([vizinho.fim, hoje]) } : null);

    return {
      tipo,
      dia: diaDoMapa === hoje ? null : diaDoMapa,
      periodo,
      anterior: serie[posicao - 1] ?? null,
      comparacao: comparar(periodo, serie[posicao - 1], hoje),
      anteriorA: irPara(serie[posicao - 1]),
      proxima: irPara(serie[posicao + 1]),
      ano: desenharOAno(anoDe(diaDoMapa), { periodos, hoje, escolhido: { tipo, inicio: periodo.inicio } }),
    };
  }

  raiz.MapaDoAno = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
