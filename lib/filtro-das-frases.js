'use strict';

(function (raiz) {
  const { IDIOMAS } = raiz;
  const { fonteDaFrase } = raiz.Contexto;

  const TODOS = 'all';
  const ORDEM_DAS_MAIS_ANTIGAS = 'antigas';
  const STATUS_ENVIADA_AO_ANKI = 'exported';

  const foiEnviadaAoAnki = frase => frase.status === STATUS_ENVIADA_AO_ANKI;
  const IDIOMA_EM_DUVIDA = 'incerto';
  const idiomaDaFrase = frase => (frase.idiomaIncerto ? IDIOMA_EM_DUVIDA : frase.idioma || IDIOMAS.INGLES);
  const textoEmMinusculas = valor => String(valor || '').toLocaleLowerCase();

  const ehDaFonte = fonte => frase => fonteDaFrase(frase) === fonte;
  const ehDoIdioma = idioma => frase => idiomaDaFrase(frase) === idioma;
  const naoFoiEnviadaAoAnki = frase => !foiEnviadaAoAnki(frase);
  const citaOTermo = termo => frase =>
    textoEmMinusculas(frase.texto).includes(termo) || textoEmMinusculas(frase.contexto?.titulo).includes(termo);

  const idDaFrase = frase => frase.id || 0;
  const maisNovaPrimeiro = (a, b) => idDaFrase(b) - idDaFrase(a);
  const maisAntigaPrimeiro = (a, b) => idDaFrase(a) - idDaFrase(b);

  function condicoesDosFiltros({ fonte, idioma, esconderEnviadas, busca }) {
    const termo = textoEmMinusculas(String(busca).trim());
    return [
      fonte !== TODOS && ehDaFonte(fonte),
      idioma !== TODOS && ehDoIdioma(idioma),
      esconderEnviadas && naoFoiEnviadaAoAnki,
      termo && citaOTermo(termo),
    ].filter(Boolean);
  }

  function filtrarFrases(frases, filtros) {
    const condicoes = condicoesDosFiltros(filtros);
    const ordem = filtros.ordem === ORDEM_DAS_MAIS_ANTIGAS ? maisAntigaPrimeiro : maisNovaPrimeiro;
    return frases.filter(frase => condicoes.every(condicao => condicao(frase))).sort(ordem);
  }

  function contarPorIdioma(frases) {
    const contagem = new Map();
    for (const idioma of frases.map(idiomaDaFrase)) contagem.set(idioma, (contagem.get(idioma) || 0) + 1);
    return [...Object.values(IDIOMAS), IDIOMA_EM_DUVIDA].filter(i => contagem.has(i)).map(i => [i, contagem.get(i)]);
  }

  raiz.FiltroDasFrases = { filtrarFrases, contarPorIdioma, idiomaDaFrase, foiEnviadaAoAnki, IDIOMA_EM_DUVIDA, STATUS_ENVIADA_AO_ANKI };
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
