'use strict';

(function (raiz) {
  const LISTA_DE_MODELOS = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1';
  const VEREDITO = Object.freeze({ VALIDA: 'valida', RECUSADA: 'recusada', SEM_RESPOSTA: 'sem_resposta' });
  const STATUS_DA_CHAVE_RECUSADA = new Set([400, 401, 403]);
  const CABE_NO_CABECALHO = /^[\x21-\x7e]+$/;

  function vereditoDoStatus(status) {
    if (status === 200) return VEREDITO.VALIDA;
    return STATUS_DA_CHAVE_RECUSADA.has(status) ? VEREDITO.RECUSADA : VEREDITO.SEM_RESPOSTA;
  }

  async function conferir(chave, buscar = fetch) {
    if (!CABE_NO_CABECALHO.test(chave)) return VEREDITO.RECUSADA;
    try {
      const resposta = await buscar(LISTA_DE_MODELOS, { method: 'GET', headers: { 'x-goog-api-key': chave } });
      return vereditoDoStatus(resposta.status);
    } catch {
      return VEREDITO.SEM_RESPOSTA;
    }
  }

  raiz.ConferenciaDaChaveDoGemini = Object.freeze({ conferir, VEREDITO });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
