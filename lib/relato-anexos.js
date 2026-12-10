'use strict';

(function (raiz) {
  // Os mesmos limites do Worker (relato/worker/src/esquema.mjs): o que passa daqui ele aceita.
  const TIPOS = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
  const MAXIMO = 3;
  const TETO_EM_BYTES = 5 * 1024 * 1024;

  const PROBLEMA = Object.freeze({ TIPO: 'tipo', TAMANHO: 'tamanho', QUANTOS: 'quantos' });

  const DATA_URL = /^data:([a-z]+\/[a-z0-9.+-]+);base64,/;
  const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

  function problemaDe(arquivo, cabem) {
    if (!TIPOS.includes(arquivo?.type)) return PROBLEMA.TIPO;
    if (!(arquivo.size <= TETO_EM_BYTES)) return PROBLEMA.TAMANHO;
    if (cabem <= 0) return PROBLEMA.QUANTOS;
    return null;
  }

  // Decide, sem ler nada, quais arquivos entram: a ordem é a da pessoa, e o problema dito é o primeiro achado.
  function avaliar(arquivos, jaAnexados) {
    const aceitos = [];
    let problema = null;
    for (const arquivo of arquivos) {
      const deste = problemaDe(arquivo, MAXIMO - jaAnexados - aceitos.length);
      if (deste) problema ??= deste;
      else aceitos.push(arquivo);
    }
    return { aceitos, problema };
  }

  const bytesDoBase64 = base64 => (base64.length / 4) * 3 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0);

  function eImagemAceita(valor) {
    if (typeof valor !== 'string') return false;
    const achado = DATA_URL.exec(valor.slice(0, 80));
    if (!achado || !TIPOS.includes(achado[1])) return false;
    const base64 = valor.slice(achado[0].length);
    return base64.length % 4 === 0 && BASE64.test(base64) && bytesDoBase64(base64) <= TETO_EM_BYTES;
  }

  const doCorpo = anexos => (Array.isArray(anexos) ? anexos.filter(eImagemAceita).slice(0, MAXIMO) : []);

  raiz.RelatoAnexos = Object.freeze({ TIPOS, MAXIMO, TETO_EM_BYTES, PROBLEMA, avaliar, doCorpo });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
