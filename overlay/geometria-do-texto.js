'use strict';

(function (raiz) {
  const LETRA = /[\p{L}\p{M}\p{N}]/u;

  function dentroDaCaixa(r, caixa) {
    return r.left >= caixa.left - 1 && r.right <= caixa.right + 1
      && r.top >= caixa.top - 1 && r.bottom <= caixa.bottom + 1;
  }

  function pedacosDeTexto(faixa) {
    const comum = faixa.commonAncestorContainer;
    if (comum.nodeType === Node.TEXT_NODE) {
      return faixa.endOffset > faixa.startOffset ? [{ no: comum, inicio: faixa.startOffset, fim: faixa.endOffset }] : [];
    }
    const pedacos = [];
    const andador = document.createTreeWalker(comum, NodeFilter.SHOW_TEXT);
    for (let no = andador.nextNode(); no; no = andador.nextNode()) {
      const pedaco = faixa.intersectsNode(no) && pedacoDoNo(faixa, no);
      if (pedaco) pedacos.push(pedaco);
    }
    return pedacos;
  }

  function pedacoDoNo(faixa, no) {
    const inicio = no === faixa.startContainer ? faixa.startOffset : 0;
    const fim = no === faixa.endContainer ? faixa.endOffset : no.length;
    return fim > inicio ? { no, inicio, fim } : null;
  }

  function retangulos(no, inicio, fim) {
    const trecho = document.createRange();
    trecho.setStart(no, inicio);
    trecho.setEnd(no, fim);
    return [...trecho.getClientRects()].filter(r => r.width > 0 && r.height > 0);
  }

  function juntarPorLinha(caixas) {
    const linhasDoTexto = [];
    for (const r of caixas) {
      const mesma = linhasDoTexto.find(linha => naMesmaLinha(linha, r));
      if (mesma) estenderALinha(mesma, r);
      else linhasDoTexto.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height });
    }
    return linhasDoTexto.sort((a, b) => a.top - b.top || a.left - b.left);
  }

  function naMesmaLinha(linha, r) {
    const meio = linha.height / 2;
    return r.top < linha.bottom - meio && r.bottom > linha.top + meio;
  }

  function estenderALinha(linha, r) {
    linha.left = Math.min(linha.left, r.left);
    linha.right = Math.max(linha.right, r.right);
    linha.top = Math.min(linha.top, r.top);
    linha.bottom = Math.max(linha.bottom, r.bottom);
    linha.height = linha.bottom - linha.top;
  }

  function grifosDasPalavras(pedacos, palavras) {
    const texto = pedacos.map(({ no, inicio, fim }) => no.data.slice(inicio, fim)).join('');
    const caixas = [];
    let cursor = 0;
    for (const palavra of palavras) {
      const achada = raiz.Veio.posicaoDaPalavra(texto.slice(cursor), palavra);
      if (achada < 0) continue;
      const inicio = cursor + achada;
      const fim = inicio + palavra.length;
      if (!palavraInteira(texto, inicio, fim)) continue;
      cursor = fim;
      caixas.push(...retangulosDoTrecho(pedacos, inicio, fim));
    }
    return caixas;
  }

  function palavraInteira(texto, inicio, fim) {
    return !letraEm(texto, inicio - 1) && !letraEm(texto, fim);
  }

  function letraEm(texto, posicao) {
    return LETRA.test(texto[posicao] || '');
  }

  function retangulosDoTrecho(pedacos, inicio, fim) {
    const caixas = [];
    let deslocamento = 0;
    for (const { no, inicio: comeco, fim: final } of pedacos) {
      const de = Math.max(inicio, deslocamento);
      const ate = Math.min(fim, deslocamento + final - comeco);
      if (ate > de) caixas.push(...retangulos(no, comeco + de - deslocamento, comeco + ate - deslocamento));
      deslocamento += final - comeco;
    }
    return caixas;
  }

  raiz.GeometriaDoTexto = Object.freeze({ pedacosDeTexto, retangulos, juntarPorLinha, grifosDasPalavras, dentroDaCaixa });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
