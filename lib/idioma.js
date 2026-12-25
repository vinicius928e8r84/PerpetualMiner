'use strict';

(function (raiz) {
  const CIRILICO = /[\u0400-\u04FF]/;
  const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
  const HANGUL = /\p{Script=Hangul}/u;
  const HAN = /\p{Script=Han}/gu;
  const ESCRITA_ASIATICA = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Han}]/u;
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
  const FALAS_QUE_DECIDEM_O_IDIOMA_DO_VIDEO = 7;
  const PALAVRAS_PARA_CONTRARIAR_O_VIDEO = 3;
  const VANTAGEM_PARA_CONTRARIAR_O_VIDEO = 0.45;
  const EVIDENCIA_PARA_CONTRARIAR_O_VIDEO = 9;
  const LETRA_FORA_DO_ALFABETO = Object.freeze({
    en: /(?![a-z])\p{L}/u,
    ru: /(?![а-яё])\p{L}/u,
  });

  const IDIOMAS = Object.freeze({
    INGLES: 'Inglês',
    RUSSO: 'Russo',
    ESPANHOL: 'Espanhol',
    FRANCES: 'Francês',
    JAPONES: 'Japonês',
    ALEMAO: 'Alemão',
    COREANO: 'Coreano',
    ITALIANO: 'Italiano',
    CHINES: 'Chinês',
    PORTUGUES: 'Português',
  });
  const NOME_POR_CODIGO = Object.freeze({
    en: IDIOMAS.INGLES,
    ru: IDIOMAS.RUSSO,
    es: IDIOMAS.ESPANHOL,
    fr: IDIOMAS.FRANCES,
    ja: IDIOMAS.JAPONES,
    de: IDIOMAS.ALEMAO,
    ko: IDIOMAS.COREANO,
    it: IDIOMAS.ITALIANO,
    zh: IDIOMAS.CHINES,
    pt: IDIOMAS.PORTUGUES,
  });
  const CODIGO_POR_NOME = new Map(Object.entries(NOME_POR_CODIGO).map(([codigo, nome]) => [nome, codigo]));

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

  function notasDosTrigramas(texto) {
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
    return { trigramas, notas };
  }

  function pelosTrigramas(texto, declarado) {
    const { trigramas, notas } = notasDosTrigramas(texto);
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

  const limpar = texto => String(texto ?? '').normalize('NFC').toLowerCase();

  const semRegiao = declarado => String(declarado).toLowerCase().split('-')[0];

  function identificarIdioma(texto, declarado = '') {
    const limpo = limpar(texto);
    const dito = semRegiao(declarado);
    const asiatico = pelaEscritaAsiatica(limpo, dito);
    if (asiatico !== undefined) return asiatico;
    return semModelo(limpo) ? null : pelasLetrasDoCirilico(limpo) || pelosTrigramas(limpo, dito);
  }

  const palavrasDe = texto => (texto.match(PALAVRA) || []).length;

  function codigosProvaveis(texto) {
    if (texto.match(HAN)) return ['zh', 'ja'];
    return semModelo(texto) ? [] : notasDosTrigramas(texto).notas.map(n => n.codigo);
  }

  const candidatosDoIdioma = texto => codigosProvaveis(limpar(texto)).map(codigo => NOME_POR_CODIGO[codigo]).filter(Boolean).slice(0, 2);

  const PerguntaDoIdioma = {
    ligada: false,
    espera: frase => PerguntaDoIdioma.ligada && frase.idiomaIncerto === true,
  };

  function claramenteDeOutro(texto, idioma) {
    if (palavrasDe(texto) < PALAVRAS_PARA_CONTRARIAR_O_VIDEO) return false;
    const { trigramas, notas } = notasDosTrigramas(texto);
    const vantagem = notas[0].nota - notas.find(n => n.codigo === idioma).nota;
    return vantagem >= VANTAGEM_PARA_CONTRARIAR_O_VIDEO && vantagem * trigramas.length >= EVIDENCIA_PARA_CONTRARIAR_O_VIDEO;
  }

  function podeSerDoIdioma(texto, idioma) {
    const limpo = limpar(texto);
    if (LETRA_FORA_DO_ALFABETO[idioma].test(limpo)) return false;
    return palavrasDe(limpo) > 0 && !claramenteDeOutro(limpo, idioma);
  }

  function idiomaDoVideo(certas, declarado) {
    if (!certas.length) return LETRA_FORA_DO_ALFABETO[semRegiao(declarado)] && semRegiao(declarado);
    return Object.keys(LETRA_FORA_DO_ALFABETO).find(codigo => certas.filter(c => c === codigo).length * 2 >= certas.length);
  }

  function segueOVideo(fala, { dominante, dito, anteriorFicouDeFora }) {
    if (!dominante || fala.certo === dominante) return false;
    if (dito && dito !== dominante) return false;
    if (anteriorFicouDeFora && !fala.certo) return false;
    return podeSerDoIdioma(fala.texto, dominante);
  }

  function registrarFala(video, certo, idioma) {
    if (certo) video.certas.push(certo);
    if (video.certas.length > FALAS_QUE_DECIDEM_O_IDIOMA_DO_VIDEO) video.certas.shift();
    video.anteriorFicouDeFora = !LETRA_FORA_DO_ALFABETO[idioma];
  }

  function acompanharIdiomaDoVideo() {
    const video = { certas: [], anteriorFicouDeFora: false };

    return function idiomaDaFala(texto, declarado = '') {
      const certo = identificarIdioma(texto, declarado);
      const dominante = idiomaDoVideo(video.certas, declarado);
      const contexto = { dominante, dito: semRegiao(declarado), anteriorFicouDeFora: video.anteriorFicouDeFora };
      const idioma = segueOVideo({ texto, certo }, contexto) ? dominante : certo;
      registrarFala(video, certo, idioma);
      return idioma;
    };
  }

  function acompanharIdiomaPorVideo(enderecoAtual) {
    let endereco = null;
    let idiomaDaFala = null;
    return function idiomaDaLinha({ texto, declarado }) {
      if (endereco !== enderecoAtual()) idiomaDaFala = acompanharIdiomaDoVideo();
      endereco = enderecoAtual();
      return idiomaDaFala(texto, declarado);
    };
  }

  function idiomaDaCaptura(texto, codigo = identificarIdioma(texto)) {
    const idioma = NOME_POR_CODIGO[codigo];
    return idioma ? { idioma } : { idioma: detectarIdioma(texto), idiomaIncerto: true };
  }

  function contarLetras(texto) {
    return (String(texto ?? '').match(/[A-Za-z\u0400-\u04FF]/g) || []).length;
  }

  function temEscritaAsiatica(texto) {
    return ESCRITA_ASIATICA.test(String(texto ?? ''));
  }

  function idiomaDe(codigo) {
    return NOME_POR_CODIGO[codigo] || IDIOMAS.INGLES;
  }

  function codigoDoIdioma(nome) {
    return CODIGO_POR_NOME.get(nome) || 'en';
  }

  function ehRussa(frase) {
    return frase.idioma === IDIOMAS.RUSSO || detectarIdioma(frase.texto || '') === IDIOMAS.RUSSO;
  }

  function codigoDaFrase(frase) {
    return ehRussa(frase) ? 'ru' : codigoDoIdioma(frase.idioma);
  }

  function idiomaAposEditar(frase, novoTexto) {
    const doTexto = detectarIdioma(novoTexto);
    const continuaComOSeu = doTexto === IDIOMAS.INGLES && frase.idioma && frase.idioma !== IDIOMAS.RUSSO;
    return continuaComOSeu ? frase.idioma : doTexto;
  }

  raiz.IDIOMAS = IDIOMAS;
  raiz.detectarIdioma = detectarIdioma;
  raiz.identificarIdioma = identificarIdioma;
  raiz.candidatosDoIdioma = candidatosDoIdioma;
  raiz.PerguntaDoIdioma = PerguntaDoIdioma;
  raiz.acompanharIdiomaDoVideo = acompanharIdiomaDoVideo;
  raiz.acompanharIdiomaPorVideo = acompanharIdiomaPorVideo;
  raiz.idiomaDaCaptura = idiomaDaCaptura;
  raiz.contarLetras = contarLetras;
  raiz.temEscritaAsiatica = temEscritaAsiatica;
  raiz.idiomaDe = idiomaDe;
  raiz.codigoDoIdioma = codigoDoIdioma;
  raiz.ehRussa = ehRussa;
  raiz.codigoDaFrase = codigoDaFrase;
  raiz.idiomaAposEditar = idiomaAposEditar;
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
