'use strict';

(function (raiz) {
  const ANCESTRAIS_DA_FORMA = 3;
  const NOME_DE_ATRIBUTO = /^[A-Za-z_:][-\w:.]*$/;
  const ID_DO_VIDEO = /^[\w-]{1,40}$/;
  const PLAYERS_COM_O_ID_NO_ENDERECO = Object.freeze([
    { host: /(?:^|\.)youtube\.com$/, caminho: /^\/watch$/, parametro: 'v' },
  ]);

  function urlWeb(href) {
    try {
      const url = new URL(href);
      return ['http:', 'https:'].includes(url.protocol) ? url : null;
    } catch {
      return null;
    }
  }

  function idDoVideoNoEndereco(url, { host, caminho, parametro }) {
    if (!host.test(url.hostname) || !caminho.test(url.pathname)) return null;
    const id = url.searchParams.get(parametro);
    return ID_DO_VIDEO.test(id || '') ? [parametro, id] : null;
  }

  function enderecoLimpo(href) {
    const url = urlWeb(href);
    if (!url) return null;
    const ids = PLAYERS_COM_O_ID_NO_ENDERECO.map(player => idDoVideoNoEndereco(url, player)).filter(Boolean);
    const resto = new URLSearchParams(ids).toString();
    return `${url.origin}${url.pathname}${resto ? `?${resto}` : ''}`;
  }

  const formaDoElemento = no => ({
    tag: no.localName,
    classes: [...no.classList],
    atributos: no.getAttributeNames().filter(nome => nome !== 'class' && NOME_DE_ATRIBUTO.test(nome)),
  });

  function formaDaLegenda(elemento) {
    const forma = [];
    for (let no = elemento; no && forma.length <= ANCESTRAIS_DA_FORMA; no = no.parentElement) forma.push(formaDoElemento(no));
    return forma;
  }

  const segundosDe = valor => (Number.isFinite(valor) ? valor : null);
  const temTexto = legenda => Boolean(legenda?.texto);

  function leitorDe(legenda) {
    return temTexto(legenda) ? legenda.leitor : 'nenhum';
  }

  function legendaPrivada(legenda) {
    if (!temTexto(legenda)) return null;
    const [elemento] = legenda.elementos || [];
    return { texto: legenda.texto, forma: elemento ? formaDaLegenda(elemento) : [] };
  }

  const tempoDoVideo = video => (video ? { atual: segundosDe(video.currentTime), duracao: segundosDe(video.duration) } : null);

  function doPublico({ documento, fonte, legenda, video, botao, tocando, idiomaDaCaptura, tentativa, tentado }) {
    return {
      fonte,
      leitor: leitorDe(legenda),
      haVideo: Boolean(video),
      videos: documento.querySelectorAll('video').length,
      telaCheia: Boolean(documento.fullscreenElement),
      tocando,
      idiomaDaCaptura,
      ultimaTentativa: tentativa?.codigo ?? null,
      botao,
      ...(tentado && { tentado }),
    };
  }

  function doPrivado({ endereco, legenda, video, tentativa, frase }) {
    return {
      endereco: enderecoLimpo(endereco),
      legenda: legendaPrivada(legenda),
      tempoDoVideo: tempoDoVideo(video),
      ultimaTentativaDeMinerar: tentativa?.texto ?? null,
      frase,
    };
  }

  function montar({ idiomaDaCaptura = null, tentativa = null, frase = null, tentado = null, ...dados }) {
    const completos = { idiomaDaCaptura, tentativa, frase, tentado, ...dados };
    return { publico: doPublico(completos), privado: doPrivado(completos) };
  }

  raiz.RelatoDoVideo = Object.freeze({ enderecoLimpo, formaDaLegenda, montar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
