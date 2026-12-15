'use strict';

// PROTÓTIPO DESCARTÁVEL (ticket #1055). Perfil de teste: tudo aqui é inventado.
// Um ano de 2026 gerado por um sorteio com semente fixa, para os números de todas
// as telas saírem da mesma conta (semana, mês, ano e marcos batem entre si).

(function (raiz) {
  const ANO = 2026;
  const PRIMEIRO = 2;
  const ULTIMO = 347;
  const HOJE = 348;
  const DIAS_NO_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const DIAS_DA_SEMANA = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo'];
  const DIAS_CURTOS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const IDIOMAS = { en: 'Inglês', ru: 'Russo' };

  const FONTES = {
    slow: { nome: 'Slow Horses', tipo: 'Série', idioma: 'en', video: true },
    bear: { nome: 'The Bear', tipo: 'Série', idioma: 'en', video: true },
    veri: { nome: 'Veritasium', tipo: 'Canal', idioma: 'en', video: true },
    guard: { nome: 'The Guardian', tipo: 'Site', idioma: 'en', video: false },
    habits: { nome: 'Atomic Habits', tipo: 'Livro', idioma: 'en', video: false },
    kuhnya: { nome: 'Кухня', tipo: 'Série', idioma: 'ru', video: true },
    dud: { nome: 'вДудь', tipo: 'Canal', idioma: 'ru', video: true },
    master: { nome: 'Мастер и Маргарита', tipo: 'Livro', idioma: 'ru', video: false },
  };

  function sorteio(semente) {
    let s = semente;
    return function () {
      s = (s + 0x6D2B79F5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const inicioDoMes = m => DIAS_NO_MES.slice(0, m).reduce((a, b) => a + b, 0);
  const indice = (mes, dia) => inicioDoMes(mes) + dia - 1;
  const diaDaSemana = i => (i + 3) % 7;

  function dataDe(i) {
    let mes = 0;
    let resto = i;
    while (resto >= DIAS_NO_MES[mes]) {
      resto -= DIAS_NO_MES[mes];
      mes += 1;
    }
    return { dia: resto + 1, mes, diaDaSemana: diaDaSemana(i) };
  }

  const PESOS_POR_MES = {
    slow: [6, 6, 6, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 0.3, 5, 5],
    bear: [0.2, 0.2, 0.2, 5, 5, 5, 5, 1, 1, 0.2, 0.2, 0.2],
    veri: [1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5],
    guard: [0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6, 0.6],
    habits: [0, 0, 0, 0, 0, 1.5, 1.5, 1.5, 0, 0, 0, 0],
    kuhnya: [0, 0, 0, 0, 2.8, 2.8, 2.8, 3.6, 3.6, 3.6, 2.8, 2.8],
    dud: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1],
    master: [0, 0, 0, 0, 0, 0, 0, 0, 1.5, 1.5, 1.5, 0.8],
  };

  function pesosDoDia(i) {
    const { mes } = dataDe(i);
    return Object.fromEntries(Object.entries(PESOS_POR_MES).map(([chave, porMes]) => [chave, porMes[mes]]));
  }

  const PROBABILIDADE_DE_MINERAR = [0.32, 0.42, 0.56, 0.46, 0.38, 0.3, 0.46, 0.5, 0.56, 0.52, 0.5, 0.5];

  const DIAS_FIXOS = {
    [indice(10, 30)]: { slow: 3, kuhnya: 2 },
    [indice(11, 1)]: {},
    [indice(11, 2)]: { slow: 4, veri: 2 },
    [indice(11, 3)]: { kuhnya: 3, master: 1 },
    [indice(11, 4)]: {},
    [indice(11, 5)]: { slow: 5, kuhnya: 2, veri: 2 },
    [indice(11, 6)]: { master: 2, guard: 2 },
    [indice(11, 7)]: { slow: 2, veri: 2 },
    [indice(11, 8)]: { slow: 4, kuhnya: 3 },
    [indice(11, 9)]: {},
    [indice(11, 10)]: { slow: 3, kuhnya: 4, guard: 2 },
    [indice(11, 11)]: { veri: 3 },
    [indice(11, 12)]: { slow: 5, veri: 3, master: 3 },
    [indice(11, 13)]: { kuhnya: 2, master: 1 },
    [indice(11, 14)]: { slow: 2 },
  };

  const ENVIOS_FIXOS = {
    [indice(11, 2)]: { en: 8, ru: 4 },
    [indice(11, 6)]: { en: 7, ru: 4 },
    [indice(11, 10)]: { en: 12, ru: 5 },
    [indice(11, 13)]: { en: 10, ru: 4 },
  };

  const INICIO_DOS_FIXOS = indice(10, 30);
  const SEQUENCIA = { de: indice(7, 4), ate: indice(7, 26) };
  const DIA_MAIS_FORTE = { i: indice(2, 14), frases: 31 };

  const FERIAS = { de: indice(6, 10), ate: indice(6, 19) };
  const DIAS_QUE_MINERA = new Set([PRIMEIRO, DIA_MAIS_FORTE.i]);
  const DIAS_QUE_NAO_MINERA = new Set([SEQUENCIA.de - 1, SEQUENCIA.ate + 1]);
  const dentroDe = (i, periodo) => i >= periodo.de && i <= periodo.ate;
  const ehFimDeSemana = i => diaDaSemana(i) >= 5;
  const somar = valores => valores.reduce((a, b) => a + b, 0);

  function diaVazio() {
    return {
      frases: 0, porFonte: {}, en: 0, ru: 0, automatica: 0, termos: { en: 0, ru: 0 },
      cartoes: { en: 0, ru: 0 }, amadureceram: { en: 0, ru: 0 }, estudou: false, revisoes: 0,
    };
  }

  function minerouNoDia(i, sorte, seguidos) {
    if (DIAS_QUE_NAO_MINERA.has(i)) return false;
    if (dentroDe(i, SEQUENCIA)) return true;
    if (seguidos >= 9) return false;
    if (DIAS_QUE_MINERA.has(i)) return true;
    return sorte < PROBABILIDADE_DE_MINERAR[dataDe(i).mes] + (ehFimDeSemana(i) ? 0.12 : 0);
  }

  function quantasFrases(i, r) {
    if (i === DIA_MAIS_FORTE.i) return DIA_MAIS_FORTE.frases;
    return Math.min(24, 1 + Math.floor(r() * r() * 19) + (ehFimDeSemana(i) ? 2 : 0));
  }

  function fonteSorteada(roleta, sorte) {
    const temFavorita = Boolean(roleta.pesos[roleta.favorita]);
    let alvo = sorte * (temFavorita ? roleta.total * 2 : roleta.total);
    for (const [chave, peso] of Object.entries(roleta.pesos)) {
      alvo -= peso;
      if (alvo <= 0) return chave;
    }
    return temFavorita ? roleta.favorita : 'veri';
  }

  function minerarODia(dia, i, r) {
    const quanto = quantasFrases(i, r);
    const pesos = pesosDoDia(i);
    const roleta = { pesos, total: somar(Object.values(pesos)), favorita: Object.keys(pesos)[Math.floor(r() * 8)] };
    for (let n = 0; n < quanto; n += 1) {
      const escolhida = fonteSorteada(roleta, r());
      dia.porFonte[escolhida] = (dia.porFonte[escolhida] || 0) + 1;
    }
  }

  function sortearAMineracao(dias, r) {
    let seguidos = 0;
    for (let i = PRIMEIRO; i < INICIO_DOS_FIXOS; i += 1) {
      const minerou = minerouNoDia(i, r(), seguidos);
      seguidos = minerou ? seguidos + 1 : 0;
      if (minerou) minerarODia(dias[i], i, r);
    }
    for (const [i, porFonte] of Object.entries(DIAS_FIXOS)) dias[i].porFonte = { ...porFonte };
  }

  const termosDaFrase = sorte => [0.03, 0.78].filter(corte => sorte >= corte).length;

  function contarAFrase(dia, fonte, r) {
    if (fonte.video && r() < 0.47) dia.automatica += 1;
    dia.termos[fonte.idioma] += termosDaFrase(r());
  }

  function contarAsFrases(dia, r) {
    for (const [chave, n] of Object.entries(dia.porFonte)) {
      const fonte = FONTES[chave];
      dia.frases += n;
      dia[fonte.idioma] += n;
      for (let k = 0; k < n; k += 1) contarAFrase(dia, fonte, r);
    }
  }

  function enviaHoje(dia, i, pendentes, r) {
    if (i < 7) return false;
    if (dia.frases === 0) return false;
    if (r() < 0.3) return true;
    return pendentes.en + pendentes.ru > 45;
  }

  function enviarOsCartoes(dia, i, pendentes, r) {
    if (i >= INICIO_DOS_FIXOS) {
      dia.cartoes = { ...dia.cartoes, ...ENVIOS_FIXOS[i] };
      return;
    }
    if (!enviaHoje(dia, i, pendentes, r)) return;
    dia.cartoes = { en: Math.round(pendentes.en * 0.93), ru: Math.round(pendentes.ru * 0.93) };
    pendentes.en = 0;
    pendentes.ru = 0;
  }

  const podeEstudar = i => i >= 9 && !dentroDe(i, FERIAS);

  function estudarNoDia(dia, i, r) {
    if (!podeEstudar(i)) return;
    if (r() >= (ehFimDeSemana(i) ? 0.62 : 0.84)) return;
    dia.estudou = true;
    dia.revisoes = Math.round(24 + r() * 58 + i * 0.13);
  }

  function amadurecerOsCartoes(dias, i, idioma, r) {
    for (let k = 0; k < dias[i].cartoes[idioma]; k += 1) {
      const quando = i + 28 + Math.floor(r() * 52);
      if (r() < 0.56 && quando <= ULTIMO) dias[quando].amadureceram[idioma] += 1;
    }
  }

  function gerarDias() {
    const r = sorteio(20261215);
    const dias = Array.from({ length: 365 }, diaVazio);
    sortearAMineracao(dias, r);
    const pendentes = { en: 0, ru: 0 };
    for (let i = PRIMEIRO; i <= ULTIMO; i += 1) {
      contarAsFrases(dias[i], r);
      pendentes.en += dias[i].termos.en;
      pendentes.ru += dias[i].termos.ru;
      enviarOsCartoes(dias[i], i, pendentes, r);
      estudarNoDia(dias[i], i, r);
    }
    for (let i = PRIMEIRO; i <= ULTIMO; i += 1) {
      amadurecerOsCartoes(dias, i, 'en', r);
      amadurecerOsCartoes(dias, i, 'ru', r);
    }
    dias[ULTIMO].amadureceram = { en: 0, ru: 0 };
    return dias;
  }

  const DIAS = gerarDias();
  const MADURAS_ANTES = { en: 29, ru: 0 };

  function resumoVazio(de, fim) {
    return {
      de, ate: fim, frases: 0, porIdioma: { en: 0, ru: 0 }, diasMinerando: 0,
      diaMaisForte: { i: de, frases: 0 }, sequencia: { dias: 0, de, ate: de },
      termos: 0, cartoes: 0, cartoesPorIdioma: { en: 0, ru: 0 }, envios: 0,
      amadureceram: 0, amadureceramPorIdioma: { en: 0, ru: 0 },
      diasDeEstudo: 0, revisoes: 0, automatica: 0, escolhida: 0, porDia: [],
    };
  }

  function somarODia(s, d) {
    s.porDia.push(d.frases);
    s.frases += d.frases;
    s.porIdioma.en += d.en;
    s.porIdioma.ru += d.ru;
    s.automatica += d.automatica;
    s.termos += d.termos.en + d.termos.ru;
    s.cartoesPorIdioma.en += d.cartoes.en;
    s.cartoesPorIdioma.ru += d.cartoes.ru;
    s.envios += Number(d.cartoes.en + d.cartoes.ru > 0);
    s.amadureceramPorIdioma.en += d.amadureceram.en;
    s.amadureceramPorIdioma.ru += d.amadureceram.ru;
    s.diasDeEstudo += Number(d.estudou);
    s.revisoes += d.revisoes;
    s.diasMinerando += Number(d.frases > 0);
  }

  function seguirOsRecordes(s, i, corrida) {
    const frases = DIAS[i].frases;
    if (frases > s.diaMaisForte.frases) s.diaMaisForte = { i, frases };
    if (corrida > s.sequencia.dias) s.sequencia = { dias: corrida, de: i - corrida + 1, ate: i };
  }

  function maisMinerados(de, fim) {
    const porFonte = {};
    for (let i = de; i <= fim; i += 1) {
      for (const [chave, n] of Object.entries(DIAS[i].porFonte)) porFonte[chave] = (porFonte[chave] || 0) + n;
    }
    return Object.entries(porFonte)
      .map(([chave, frases]) => ({ chave, frases, ...FONTES[chave] }))
      .sort((a, b) => b.frases - a.frases);
  }

  function resumo(de, ate) {
    const fim = Math.min(ate, ULTIMO);
    const s = resumoVazio(de, fim);
    let corrida = 0;
    for (let i = de; i <= fim; i += 1) {
      somarODia(s, DIAS[i]);
      corrida = DIAS[i].frases > 0 ? corrida + 1 : 0;
      seguirOsRecordes(s, i, corrida);
    }
    s.escolhida = s.frases - s.automatica;
    s.cartoes = s.cartoesPorIdioma.en + s.cartoesPorIdioma.ru;
    s.amadureceram = s.amadureceramPorIdioma.en + s.amadureceramPorIdioma.ru;
    s.maisMinerados = maisMinerados(de, fim);
    s.madurasPorIdioma = madurasAte(fim);
    s.maduras = s.madurasPorIdioma.en + s.madurasPorIdioma.ru;
    return s;
  }

  function madurasAte(i) {
    const m = { ...MADURAS_ANTES };
    for (let k = PRIMEIRO; k <= Math.min(i, ULTIMO); k += 1) {
      m.en += DIAS[k].amadureceram.en;
      m.ru += DIAS[k].amadureceram.ru;
    }
    return m;
  }

  function diaEmQueChegou(alvo, quanto) {
    let soma = quanto === 'maduras' ? MADURAS_ANTES.en + MADURAS_ANTES.ru : 0;
    for (let i = PRIMEIRO; i <= ULTIMO; i += 1) {
      soma += quanto === 'maduras' ? DIAS[i].amadureceram.en + DIAS[i].amadureceram.ru : DIAS[i].frases;
      if (soma >= alvo) return i;
    }
    return null;
  }

  // Frases por semana (segunda a domingo) do ano inteiro: 53 colunas.
  const colunaDe = i => Math.floor((i + 3) / 7);
  function porSemana(campo = 'frases') {
    const semanas = Array.from({ length: 53 }, () => 0);
    for (let i = PRIMEIRO; i <= ULTIMO; i += 1) semanas[colunaDe(i)] += DIAS[i][campo];
    return semanas;
  }

  const num = n => n.toLocaleString('pt-BR');
  const dataLonga = i => `${dataDe(i).dia} de ${MESES[dataDe(i).mes]}`;
  const dataCurta = i => `${dataDe(i).dia} ${MESES_CURTOS[dataDe(i).mes]}`;
  const nomeDoDia = i => DIAS_DA_SEMANA[diaDaSemana(i)];

  function intervalo(de, ate) {
    const a = dataDe(de);
    const b = dataDe(ate);
    return a.mes === b.mes ? `${a.dia} a ${b.dia} de ${MESES[b.mes]}` : `${a.dia} de ${MESES_CURTOS[a.mes]} a ${b.dia} de ${MESES_CURTOS[b.mes]}`;
  }

  const SEMANA_DE = indice(11, 7);
  const semana = (quantasAtras = 0) => resumo(SEMANA_DE - 7 * quantasAtras, SEMANA_DE + 6 - 7 * quantasAtras);
  const mes = m => resumo(Math.max(inicioDoMes(m), PRIMEIRO), inicioDoMes(m) + DIAS_NO_MES[m] - 1);
  const ano = () => resumo(PRIMEIRO, ULTIMO);

  const MARCOS = [
    { chave: 'frases-100', numero: '100', nome: 'Frases mineradas', i: diaEmQueChegou(100, 'frases') },
    { chave: 'maduras-500', numero: '500', nome: 'palavras Maduras', i: diaEmQueChegou(500, 'maduras') },
    { chave: 'frases-1000', numero: '1.000', nome: 'Frases mineradas', i: diaEmQueChegou(1000, 'frases') },
    { chave: 'um-ano', numero: '1', nome: 'ano de PerpetualMiner', i: null, faltam: 365 - HOJE + PRIMEIRO, quando: '3 de janeiro de 2027' },
  ];

  const NICHO = {
    nome: 'Cozinha e restaurante',
    maduros: 58,
    total: 71,
    termos: ['simmer', 'cutting board', 'to plate up', 'нож', 'сковорода', 'жарить'],
  };

  const SUGESTOES = [
    { fonte: 'Кухня', titulo: 'Mais um episódio de Кухня', motivo: 'Faltam 13 Termos para fechar Cozinha e restaurante.' },
    { fonte: 'Slow Horses', titulo: 'Slow Horses, T2E5', motivo: 'Você parou no episódio 4, e é de onde vêm mais Frases suas.' },
    { fonte: 'Мастер и Маргарита', titulo: 'Capítulo 4 de Мастер и Маргарита', motivo: 'O Russo dos livros amadurece mais devagar: 12 Termos esperam revisão.' },
  ];

  const FRASES = [
    { grupo: 'Hoje', texto: 'He kept a low profile after the leak.', termo: 'kept a low profile', fonte: 'netflix', rotulo: 'Série', titulo: 'Slow Horses · T2E4', auto: false },
    { grupo: 'Hoje', texto: 'Let it simmer for ten minutes.', termo: 'simmer', fonte: 'youtube', rotulo: 'YouTube', titulo: 'Veritasium', auto: true },
    { grupo: 'Ontem', texto: 'Он так и не сказал спасибо.', termo: 'так и не', fonte: 'netflix', rotulo: 'Série', titulo: 'Кухня · T1E7', auto: false, enviada: true },
    { grupo: 'Ontem', texto: 'The meeting was put off until next week.', termo: 'put off', fonte: 'web', rotulo: 'Web', titulo: 'The Guardian', auto: false, enviada: true },
    { grupo: 'Ontem', texto: 'Нож должен быть острым.', termo: 'острым', fonte: 'netflix', rotulo: 'Série', titulo: 'Кухня · T1E7', auto: true, enviada: true },
    { grupo: 'Há 3 dias', texto: 'She was reluctant to say anything.', termo: 'reluctant', fonte: 'netflix', rotulo: 'Série', titulo: 'Slow Horses · T2E3', auto: true, enviada: true },
    { grupo: 'Há 3 dias', texto: 'Всё-таки он пришёл вовремя.', termo: 'Всё-таки', fonte: 'livro', rotulo: 'Livro', titulo: 'Мастер и Маргарита · cap. 3', auto: false, enviada: true },
    { grupo: 'Há 3 dias', texto: 'You cannot take it for granted.', termo: 'take it for granted', fonte: 'youtube', rotulo: 'YouTube', titulo: 'Veritasium', auto: false, enviada: true },
  ];

  raiz.dados = {
    ANO, PRIMEIRO, ULTIMO, HOJE, DIAS, DIAS_NO_MES, MESES, MESES_CURTOS, DIAS_DA_SEMANA, DIAS_CURTOS, IDIOMAS, FONTES,
    MARCOS, NICHO, SUGESTOES, FRASES, SEMANA_DE,
    inicioDoMes, indice, diaDaSemana, dataDe, resumo, semana, mes, ano, madurasAte, colunaDe, porSemana,
    num, dataLonga, dataCurta, nomeDoDia, intervalo,
    desde: dataLonga(PRIMEIRO),
    perfil: { nome: 'Perfil de teste', estado: 'Sincronizado' },
  };
})(globalThis.PROTO = globalThis.PROTO || {});
