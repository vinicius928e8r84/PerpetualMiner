'use strict';

(function (raiz) {
  const TIPOS = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
  const MAXIMO = 3;
  const TETO_EM_BYTES = 5 * 1024 * 1024;

  const PROBLEMA = Object.freeze({ TIPO: 'tipo', TAMANHO: 'tamanho', QUANTOS: 'quantos' });

  const DATA_URL = /^data:([a-z]+\/[a-z0-9.+-]+);base64,/;
  const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

  const PORTEIROS_DO_ARQUIVO = [
    [PROBLEMA.TIPO, arquivo => TIPOS.includes(arquivo?.type)],
    [PROBLEMA.TAMANHO, arquivo => arquivo.size <= TETO_EM_BYTES],
    [PROBLEMA.QUANTOS, (arquivo, cabem) => cabem > 0],
  ];

  const problemaDe = (arquivo, cabem) => PORTEIROS_DO_ARQUIVO.find(([, passa]) => !passa(arquivo, cabem))?.[0] ?? null;

  function avaliar(arquivos, jaAnexados) {
    const aceitos = [];
    let problema = null;
    for (const arquivo of arquivos) {
      const deste = problemaDe(arquivo, MAXIMO - jaAnexados - aceitos.length);
      if (deste === null) aceitos.push(arquivo);
      else problema ??= deste;
    }
    return { aceitos, problema };
  }

  function bytesDoBase64(base64) {
    const preenchimento = base64.length - base64.replace(/=+$/, '').length;
    return Math.floor((base64.length * 3) / 4) - preenchimento;
  }

  function partesDaDataUrl(valor) {
    if (typeof valor !== 'string') return null;
    const achado = DATA_URL.exec(valor.slice(0, 80));
    return achado ? { mime: achado[1], base64: valor.slice(achado[0].length) } : null;
  }

  const CONFERENCIAS_DA_IMAGEM = [
    ({ mime }) => TIPOS.includes(mime),
    ({ base64 }) => base64.length % 4 === 0,
    ({ base64 }) => BASE64.test(base64),
    ({ base64 }) => bytesDoBase64(base64) <= TETO_EM_BYTES,
  ];

  function eImagemAceita(valor) {
    const partes = partesDaDataUrl(valor);
    return partes !== null && CONFERENCIAS_DA_IMAGEM.every(conferir => conferir(partes));
  }

  const doCorpo = anexos => (Array.isArray(anexos) ? anexos.filter(eImagemAceita).slice(0, MAXIMO) : []);

  raiz.RelatoAnexos = Object.freeze({ TIPOS, MAXIMO, TETO_EM_BYTES, PROBLEMA, avaliar, doCorpo });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
