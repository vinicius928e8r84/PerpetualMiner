'use strict';

(function (raiz) {
  const { ehRussa } = raiz;
  const { fonteDaFrase } = raiz.Contexto;
  const { foiEnviadaAoAnki } = raiz.FiltroDasFrases;

  const SEPARADOR_DOS_TERMOS = '|';

  function termosDe(keywords) {
    const grupos = [[]];
    for (const chave of Array.isArray(keywords) ? keywords : []) {
      if (chave === SEPARADOR_DOS_TERMOS) grupos.push([]);
      else if (chave) grupos.at(-1).push(String(chave).replace(/@\d+$/, ''));
    }
    return grupos.filter(grupo => grupo.length).map(grupo => grupo.join(' '));
  }

  function tipoDaPalavra(frase, termos) {
    if (!termos.length) return null;
    return frase.autoKeyword ? 'auto' : 'termo';
  }

  function montar(frase) {
    const termos = termosDe(frase.keywords);
    return {
      publico: {
        fonte: fonteDaFrase(frase) || null,
        idioma: ehRussa(frase) ? 'ru' : 'en',
        palavra: tipoDaPalavra(frase, termos),
        estado: foiEnviadaAoAnki(frase) ? 'enviada' : 'pendente',
        termos: termos.length,
      },
      privado: { texto: frase.texto, palavras: termos, contexto: frase.contexto },
    };
  }

  raiz.RelatoDaFrase = Object.freeze({ montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
