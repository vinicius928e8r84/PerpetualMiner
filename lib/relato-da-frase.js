'use strict';

(function (raiz) {
  const { ehRussa } = raiz;
  const { fonteDaFrase } = raiz.Contexto;
  const { foiEnviadaAoAnki } = raiz.FiltroDasFrases;

  const SEPARADOR_DOS_TERMOS = '|';

  const semAPosicao = chave => String(chave).replace(/@\d+$/, '');

  const termosDe = keywords => [keywords].flat().filter(Boolean).map(semAPosicao).join(' ')
    .split(SEPARADOR_DOS_TERMOS).map(termo => termo.trim()).filter(Boolean);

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
