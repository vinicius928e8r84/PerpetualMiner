'use strict';

(function (raiz) {
  const { IDIOMAS } = raiz;
  const { fonteDaFrase } = raiz.Contexto;
  const { filtrarFrases } = raiz.FiltroDasFrases;

  const DIA_EM_MS = 24 * 60 * 60 * 1000;
  const MENOR_HORA_EM_MS = 1e12;
  const SEGUNDA_FEIRA = 1;
  const DATA_DA_LISTA = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const FONTE_COM_CANAL = 'youtube';
  const FONTES_COM_SERIE = new Set(['netflix', 'primevideo', 'max', 'disneyplus', 'starplus', 'kinopoisk']);
  const SEM_FILTRO = Object.freeze({ fonte: 'all', idioma: 'all', esconderEnviadas: false, busca: '' });

  const idiomaDaFrase = frase => frase.idioma || IDIOMAS.INGLES;
  const crescente = (a, b) => a - b;

  const numeroDoDia = (ano, mes, dia) => Date.UTC(ano, mes, dia) / DIA_EM_MS;
  const dataDoDia = dia => new Date(dia * DIA_EM_MS);
  const escrito = dia => dataDoDia(dia).toISOString().slice(0, 10);

  function diaLocal(momento) {
    const data = new Date(momento);
    return numeroDoDia(data.getFullYear(), data.getMonth(), data.getDate());
  }

  function comecoDoDiaLocal(dia) {
    const data = dataDoDia(dia);
    return new Date(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate()).getTime();
  }

  function diaNaLista(frase) {
    const [, dia, mes, ano] = (DATA_DA_LISTA.exec(frase.data) || []).map(Number);
    const naLista = numeroDoDia(ano, mes - 1, dia);
    return dataDoDia(naLista).getUTCMonth() === mes - 1 ? naLista : null;
  }

  function horaDaFrase(frase) {
    const horaDoId = Number(frase.id);
    const dia = diaNaLista(frase);
    return dia === null || dia === diaLocal(horaDoId) ? horaDoId : comecoDoDiaLocal(dia);
  }

  function agrupar(frases, chaveDe) {
    const grupos = new Map();
    for (const frase of frases) {
      const chave = chaveDe(frase);
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(frase);
    }
    return grupos;
  }

  const PERIODOS = Object.freeze({
    dia: { inicioDe: dia => dia, maisLongo: 1 },
    semana: { inicioDe: dia => dia - (dataDoDia(dia).getUTCDay() + 7 - SEGUNDA_FEIRA) % 7, maisLongo: 7 },
    mes: { inicioDe: dia => numeroDoDia(dataDoDia(dia).getUTCFullYear(), dataDoDia(dia).getUTCMonth(), 1), maisLongo: 31 },
    ano: { inicioDe: dia => numeroDoDia(dataDoDia(dia).getUTCFullYear(), 0, 1), maisLongo: 366 },
  });

  const inicioDoProximo = ({ inicioDe, maisLongo }, inicio) => inicioDe(inicio + maisLongo);

  function temHora(frase, hoje) {
    const hora = horaDaFrase(frase);
    return hora >= MENOR_HORA_EM_MS && diaLocal(hora) <= hoje;
  }

  const contagemVazia = idiomas => ({ total: 0, porIdioma: Object.fromEntries(idiomas.map(idioma => [idioma, 0])) });

  function contarPorIdioma(frases, idiomas) {
    const contagem = contagemVazia(idiomas);
    for (const frase of frases) contagem.porIdioma[idiomaDaFrase(frase)] += 1;
    contagem.total = frases.length;
    return contagem;
  }

  function somarNo(periodo, doDia) {
    periodo.total += doDia.total;
    for (const [idioma, quantas] of Object.entries(doDia.porIdioma)) periodo.porIdioma[idioma] += quantas;
  }

  function contarOsDias(frases, idiomas) {
    const porDia = agrupar(frases, frase => diaLocal(horaDaFrase(frase)));
    return [...porDia.keys()].sort(crescente).map(dia => ({ dia, ...contarPorIdioma(porDia.get(dia), idiomas) }));
  }

  function contarOPeriodo(periodo, { dias, idiomas, hoje }) {
    const contagens = new Map();
    for (let inicio = periodo.inicioDe(dias[0].dia); inicio <= hoje; inicio = inicioDoProximo(periodo, inicio)) {
      contagens.set(inicio, contagemVazia(idiomas));
    }
    for (const doDia of dias) somarNo(contagens.get(periodo.inicioDe(doDia.dia)), doDia);
    const serie = [...contagens].map(([inicio, contagem]) => ({
      inicio: escrito(inicio), fim: escrito(inicioDoProximo(periodo, inicio) - 1), ...contagem,
    }));
    return { serie, atual: serie.at(-1), anterior: serie.at(-2) ?? null };
  }

  function acharODiaMaisForte(dias) {
    const { dia, total } = dias.reduce((forte, doDia) => (doDia.total >= forte.total ? doDia : forte));
    return { dia: escrito(dia), total };
  }

  function acharAMaiorSequencia(dias) {
    let maior = { dias: 0 };
    let atual = { dias: 0 };
    for (const { dia } of dias) {
      atual = dia - 1 === atual.fim ? { dias: atual.dias + 1, inicio: atual.inicio, fim: dia } : { dias: 1, inicio: dia, fim: dia };
      if (atual.dias >= maior.dias) maior = atual;
    }
    return { dias: maior.dias, inicio: escrito(maior.inicio), fim: escrito(maior.fim) };
  }

  const SEM_TEMPO = Object.freeze({ desde: null, periodos: null, diaMaisForte: null, maiorSequencia: null, diasComFrase: null });

  function contasDoTempo(frases, idiomas, hoje) {
    if (!frases.length) return SEM_TEMPO;
    const dias = contarOsDias(frases, idiomas);
    return {
      desde: frases.reduce((menor, frase) => Math.min(menor, horaDaFrase(frase)), Infinity),
      periodos: Object.fromEntries(Object.entries(PERIODOS)
        .map(([nome, periodo]) => [nome, contarOPeriodo(periodo, { dias, idiomas, hoje })])),
      diaMaisForte: acharODiaMaisForte(dias),
      maiorSequencia: acharAMaiorSequencia(dias),
      diasComFrase: dias.length,
    };
  }

  const aparado = valor => String(valor || '').trim();
  const serieDaFrase = frase => (FONTES_COM_SERIE.has(fonteDaFrase(frase)) ? aparado(frase.contexto?.titulo) : '');
  const canalDaFrase = frase => (fonteDaFrase(frase) === FONTE_COM_CANAL ? aparado(frase.contexto?.detalhe) : '');
  const maisMineradaPrimeiro = (a, b) => b.total - a.total || a.nome.localeCompare(b.nome);

  function maisMineradas(frases, nomeDe) {
    const comNome = frases.filter(nomeDe);
    const grupos = agrupar(comNome, frase => `${fonteDaFrase(frase)} ${nomeDe(frase)}`);
    return [...grupos.values()]
      .map(grupo => ({ fonte: fonteDaFrase(grupo[0]), nome: nomeDe(grupo[0]), total: grupo.length }))
      .sort(maisMineradaPrimeiro);
  }

  function contarAOrigem(frases) {
    const automaticas = frases.filter(frase => frase.autoMiner).length;
    return { escolhidas: frases.length - automaticas, automaticas };
  }

  function contar(frases, agora) {
    if (!frases.length) return null;
    const hoje = diaLocal(agora);
    const idiomas = [...new Set(frases.map(idiomaDaFrase))];
    const comHora = frases.filter(frase => temHora(frase, hoje));
    return {
      ...contarPorIdioma(frases, idiomas),
      semHora: frases.length - comHora.length,
      ...contasDoTempo(comHora, idiomas, hoje),
      series: maisMineradas(frases, serieDaFrase),
      canais: maisMineradas(frases, canalDaFrase),
      origem: contarAOrigem(frases),
    };
  }

  function frasesDoDia(frases, agora, dia) {
    const hoje = diaLocal(agora);
    const doDia = frases.filter(frase => temHora(frase, hoje) && escrito(diaLocal(horaDaFrase(frase))) === dia);
    return filtrarFrases(doDia, SEM_FILTRO);
  }

  raiz.ContasDoHistorico = Object.freeze({ contar, frasesDoDia });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
