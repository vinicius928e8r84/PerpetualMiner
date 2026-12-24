'use strict';

(function (raiz) {
  const CIRILICO = /[\u0400-\u04FF]/;
  const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
  const HANGUL = /\p{Script=Hangul}/u;
  const HAN = /\p{Script=Han}/gu;
  const PALAVRA = /\p{L}+/gu;
  const LETRA_COM_MODELO = /[\p{Script=Latin}\p{Script=Cyrillic}]/u;
  const OUTRA_ESCRITA = /(?![\p{Script=Latin}\p{Script=Cyrillic}])\p{L}/u;
  const EM_CIRILICO = Object.freeze(['ru', 'uk']);
  const SO_DO_RUSSO = /[ыъэё]/;
  const SO_DO_UCRANIANO = /[іїєґ]/;
  const HAN_QUE_BASTA_PARA_O_CHINES = 4;
  const TRIGRAMAS_POR_IDIOMA = 400;
  const PESO_DO_TRIGRAMA_DE_FORA = -Math.log(TRIGRAMAS_POR_IDIOMA * 3);
  const VANTAGEM_MINIMA_POR_TRIGRAMA = 0.15;
  const EVIDENCIA_MINIMA_DA_LINHA = 4;
  const FRACAO_MINIMA_DE_TRIGRAMAS_CONHECIDOS = 0.4;

  const IDIOMAS = Object.freeze({
    INGLES: 'Inglês',
    RUSSO: 'Russo',
  });

  function detectarIdioma(texto) {
    return CIRILICO.test(String(texto ?? '')) ? IDIOMAS.RUSSO : IDIOMAS.INGLES;
  }

  const trigramasDe = texto => (texto.match(PALAVRA) || []).flatMap(palavra => {
    const letras = [...` ${palavra} `];
    return letras.slice(2).map((_, i) => letras.slice(i, i + 3).join(''));
  });

  let modelos = null;

  function modelosDosIdiomas() {
    modelos ??= new Map(Object.entries(raiz.TRIGRAMAS_DOS_IDIOMAS).map(([codigo, juntos]) =>
      [codigo, new Map(juntos.match(/.{3}/gu).map((trigrama, posicao) => [trigrama, -Math.log(posicao + 10)]))]));
    return modelos;
  }

  function pelaEscritaAsiatica(texto, declarado) {
    if (KANA.test(texto)) return 'ja';
    if (HANGUL.test(texto)) return 'ko';
    const han = (texto.match(HAN) || []).length;
    if (!han) return undefined;
    if (declarado === 'ja' || declarado === 'zh') return declarado;
    return han >= HAN_QUE_BASTA_PARA_O_CHINES ? 'zh' : null;
  }

  function pelasLetrasDoCirilico(texto) {
    const russo = SO_DO_RUSSO.test(texto);
    const ucraniano = SO_DO_UCRANIANO.test(texto);
    if (russo === ucraniano) return null;
    return russo ? 'ru' : 'uk';
  }

  function pelosTrigramas(texto, declarado) {
    const trigramas = trigramasDe(texto);
    const emCirilico = CIRILICO.test(texto);
    const notas = [...modelosDosIdiomas()]
      .filter(([codigo]) => EM_CIRILICO.includes(codigo) === emCirilico)
      .map(([codigo, modelo]) => ({
        codigo,
        nota: trigramas.reduce((soma, t) => soma + (modelo.get(t) ?? PESO_DO_TRIGRAMA_DE_FORA), 0) / trigramas.length,
        conhecidos: trigramas.filter(t => modelo.has(t)).length / trigramas.length,
      }))
      .sort((a, b) => b.nota - a.nota);
    const [primeiro, segundo] = notas;
    const supera = outro => {
      const vantagem = primeiro.nota - outro.nota;
      return vantagem >= VANTAGEM_MINIMA_POR_TRIGRAMA && vantagem * trigramas.length >= EVIDENCIA_MINIMA_DA_LINHA;
    };
    if (supera(segundo) && primeiro.conhecidos >= FRACAO_MINIMA_DE_TRIGRAMAS_CONHECIDOS) return primeiro.codigo;
    const dito = notas.find(n => n.codigo === declarado);
    return dito && !supera(dito) ? dito.codigo : null;
  }

  const semModelo = texto => OUTRA_ESCRITA.test(texto) || !LETRA_COM_MODELO.test(texto);

  function identificarIdioma(texto, declarado = '') {
    const limpo = String(texto ?? '').normalize('NFC').toLowerCase();
    const dito = String(declarado).toLowerCase().split('-')[0];
    const asiatico = pelaEscritaAsiatica(limpo, dito);
    if (asiatico !== undefined) return asiatico;
    return semModelo(limpo) ? null : pelasLetrasDoCirilico(limpo) || pelosTrigramas(limpo, dito);
  }

  function contarLetras(texto) {
    return (String(texto ?? '').match(/[A-Za-z\u0400-\u04FF]/g) || []).length;
  }

  function idiomaDe(codigo) {
    return codigo === 'ru' ? IDIOMAS.RUSSO : IDIOMAS.INGLES;
  }

  function ehRussa(frase) {
    return frase.idioma === IDIOMAS.RUSSO || detectarIdioma(frase.texto || '') === IDIOMAS.RUSSO;
  }

  raiz.IDIOMAS = IDIOMAS;
  raiz.detectarIdioma = detectarIdioma;
  raiz.identificarIdioma = identificarIdioma;
  raiz.contarLetras = contarLetras;
  raiz.idiomaDe = idiomaDe;
  raiz.ehRussa = ehRussa;
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
