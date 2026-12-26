'use strict';

(raiz => {
  const DIA_EM_MS = 864e5;
  const data = dia => new Date(`${dia}T00:00:00Z`);
  const escrito = momento => new Date(momento).toISOString().slice(0, 10);
  const somarDias = (dia, quantos) => escrito(+data(dia) + quantos * DIA_EM_MS);
  const diaDaSemana = dia => (data(dia).getUTCDay() + 6) % 7;
  const distancia = (de, ate) => Math.round((data(ate) - data(de)) / DIA_EM_MS);
  const mesDe = dia => Number(dia.slice(5, 7)) - 1;
  const fimDoMes = dia => escrito(Date.UTC(Number(dia.slice(0, 4)), mesDe(dia) + 1, 0));

  const LIMITES = {
    dia: dia => [dia, dia],
    semana: dia => [somarDias(dia, -diaDaSemana(dia)), somarDias(dia, 6 - diaDaSemana(dia))],
    mes: dia => [`${dia.slice(0, 7)}-01`, fimDoMes(dia)],
    ano: dia => [`${dia.slice(0, 4)}-01-01`, `${dia.slice(0, 4)}-12-31`],
  };
  const PARTE_DE = { semana: 'dia', mes: 'semana', ano: 'mes' };

  function cadaDia({ de, ate }) {
    return Array.from({ length: distancia(de, ate) + 1 }, (_, i) => somarDias(de, i));
  }

  function contarVideos(frases) {
    const videos = new Map();
    for (const { video, idioma } of frases) {
      const antes = videos.get(video) || { video, idioma, frases: 0 };
      videos.set(video, { ...antes, frases: antes.frases + 1 });
    }
    return [...videos.values()].sort((a, b) => b.frases - a.frases || a.video.localeCompare(b.video));
  }

  function criarContas({ hoje, desde, dias }) {
    const registro = dia => dias[dia] || { frases: [], revisados: 0 };
    const abre = dia => dia >= desde && dia <= hoje;

    function periodo(tipo, dia) {
      const [de, ate] = LIMITES[tipo](dia);
      return { de: de < desde ? desde : de, ate };
    }

    function resumo(intervalo) {
      const registros = cadaDia(intervalo).map(registro);
      const frases = registros.flatMap(({ frases: doDia }) => doDia);
      const ranking = contarVideos(frases);
      return {
        frases: frases.length,
        palavras: new Set(frases.map(({ termo }) => termo.toLowerCase())).size,
        videos: ranking.length,
        revisados: registros.reduce((soma, { revisados }) => soma + revisados, 0),
        diasComRegistro: registros.filter(({ frases: doDia, revisados }) => doDia.length || revisados).length,
        ranking,
      };
    }

    function partes(tipo, dia) {
      const { de, ate } = periodo(tipo, dia);
      const fim = ate > hoje ? hoje : ate;
      const lista = [];
      for (let inicio = de; inicio <= fim; inicio = somarDias(lista.at(-1).ate, 1)) {
        const parte = periodo(PARTE_DE[tipo], inicio);
        lista.push({ de: inicio, ate: parte.ate > ate ? ate : parte.ate });
      }
      return lista;
    }

    function vizinho(tipo, dia, passo) {
      const { de, ate } = periodo(tipo, dia);
      const alvo = passo < 0 ? somarDias(de, -1) : somarDias(ate, 1);
      if (!abre(alvo)) return null;
      return tipo === 'semana' ? [somarDias(dia, 7 * passo), desde, hoje].sort()[1] : alvo;
    }

    function diaEmQueChegou(campo, alvo) {
      const quanto = { frases: dia => registro(dia).frases.length, revisados: dia => registro(dia).revisados }[campo];
      let soma = 0;
      return cadaDia({ de: desde, ate: hoje }).find(dia => (soma += quanto(dia)) >= alvo);
    }

    const umAno = `${Number(desde.slice(0, 4)) + 1}${desde.slice(4)}`;
    const marcos = [
      { chave: 'frases-100', alvo: 100, campo: 'frases', nome: 'Frases mineradas' },
      { chave: 'cartoes-10000', alvo: 10000, campo: 'revisados', nome: 'Cartões revisados' },
      { chave: 'frases-250', alvo: 250, campo: 'frases', nome: 'Frases mineradas' },
    ].map(marco => ({ ...marco, dia: diaEmQueChegou(marco.campo, marco.alvo) }));
    marcos.push({ chave: 'um-ano', alvo: 1, nome: 'ano de PerpetualMiner', dia: umAno, futuro: true, faltam: distancia(hoje, umAno) });

    return { hoje, desde, registro, abre, periodo, resumo, partes, vizinho, marcos, cadaDia, somarDias, diaDaSemana, distancia, mesDe };
  }

  raiz.criarContas = criarContas;
})(globalThis);
