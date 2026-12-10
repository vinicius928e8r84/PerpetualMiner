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
      if (!faixa.intersectsNode(no)) continue;
      const inicio = no === faixa.startContainer ? faixa.startOffset : 0;
      const fim = no === faixa.endContainer ? faixa.endOffset : no.length;
      if (fim > inicio) pedacos.push({ no, inicio, fim });
    }
    return pedacos;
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
      const mesma = linhasDoTexto.find(l => r.top < l.bottom - l.height / 2 && r.bottom > l.top + l.height / 2);
      if (!mesma) {
        linhasDoTexto.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height });
        continue;
      }
      mesma.left = Math.min(mesma.left, r.left);
      mesma.right = Math.max(mesma.right, r.right);
      mesma.top = Math.min(mesma.top, r.top);
      mesma.bottom = Math.max(mesma.bottom, r.bottom);
      mesma.height = mesma.bottom - mesma.top;
    }
    return linhasDoTexto.sort((a, b) => a.top - b.top || a.left - b.left);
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
      if (letraEm(texto, inicio - 1) || letraEm(texto, fim)) continue;
      cursor = fim;
      caixas.push(...retangulosDoTrecho(pedacos, inicio, fim));
    }
    return caixas;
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
