'use strict';

(function (raiz) {
  const RPC = 'jQ1olc';
  const CAMINHO = '/_/TranslateWebserverUi/data/batchexecute';
  const PRAZO_MS = 15000;
  const LIMITE_DA_FALA = 100;
  const IDIOMAS = Object.freeze(['en', 'ru']);
  const SOTAQUE = /^(?:com?\.)?[a-z]{2,3}$/;
  const AUDIO = /jQ1olc","\[\\"(.*)\\"]/;
  const CODIGO = Object.freeze({ RECUSADA: 'tts_rejected', FORA_DO_AR: 'tts_unreachable', SEM_AUDIO: 'tts_empty', PEDIDO_RUIM: 'invalid_request' });

  const ehTexto = valor => typeof valor === 'string';
  const falhou = codigo => ({ ok: false, codigo });
  const pedidoServe = ({ lang, sotaque, texto }) => IDIOMAS.includes(lang) && ehTexto(sotaque) && SOTAQUE.test(sotaque) && ehTexto(texto) && texto.trim() !== '' && texto.trim().length <= LIMITE_DA_FALA;

  function corpoDoPedido(texto, lang) {
    const parametro = JSON.stringify([texto.trim(), lang, null, 'null']);
    const rpc = JSON.stringify([[[RPC, parametro, null, 'generic']]]);
    return `f.req=${encodeURIComponent(rpc)}&`;
  }

  function audioDaLinha(linha) {
    const achou = AUDIO.exec(linha);
    if (!achou) return '';
    try {
      return atob(achou[1]) ? achou[1] : '';
    } catch {
      return '';
    }
  }

  const audioDaResposta = texto => texto.split('\n').filter(linha => linha.includes(RPC)).map(audioDaLinha).find(audio => audio) || '';

  const codigoDoStatus = status => (status === 429 || status >= 500 ? CODIGO.FORA_DO_AR : CODIGO.RECUSADA);

  async function falar(pedido, { buscar = (...argumentos) => fetch(...argumentos) } = {}) {
    if (!pedidoServe(pedido)) return falhou(CODIGO.PEDIDO_RUIM);
    let resposta;
    let texto;
    try {
      resposta = await buscar(`https://translate.google.${pedido.sotaque}${CAMINHO}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8' },
        body: corpoDoPedido(pedido.texto, pedido.lang),
        credentials: 'omit',
        signal: AbortSignal.timeout(PRAZO_MS),
      });
      if (resposta.ok) texto = await resposta.text();
    } catch {
      return falhou(CODIGO.FORA_DO_AR);
    }
    if (!resposta.ok) return falhou(codigoDoStatus(resposta.status));
    const audio = audioDaResposta(texto);
    return audio ? { ok: true, audio } : falhou(CODIGO.SEM_AUDIO);
  }

  raiz.VozDoGoogle = Object.freeze({ falar, LIMITE_DA_FALA, CODIGO });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
