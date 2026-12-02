'use strict';

(function (raiz) {
  const ENDERECO_DO_WORKER = 'https://relatos.perpetualminer.example';
  const CAMINHO = '/relatos';
  const PRAZO_MS = 15000;
  const CASA_DAS_ISSUES = 'https://github.com/';

  const RESULTADO = Object.freeze({ ENVIADO: 'enviado', EM_REVISAO: 'emRevisao', RECUSADO: 'recusado', LIMITE: 'limite', INDISPONIVEL: 'indisponivel' });

  const linkDaIssue = corpo => (typeof corpo?.url === 'string' && corpo.url.startsWith(CASA_DAS_ISSUES) ? corpo.url : null);

  function daResposta(status, corpo) {
    if (status === 201 || (status === 200 && corpo?.repetido === true)) return { resultado: RESULTADO.ENVIADO, url: linkDaIssue(corpo), repetido: status === 200 };
    if (status === 202 && corpo?.emRevisao === true) return { resultado: RESULTADO.EM_REVISAO };
    if (status === 400) return { resultado: RESULTADO.RECUSADO };
    if (status === 429) return { resultado: RESULTADO.LIMITE, tentarDepoisDe: Number.isFinite(corpo?.tentarDepoisDe) ? corpo.tentarDepoisDe : null };
    return { resultado: RESULTADO.INDISPONIVEL };
  }

  async function lerOCorpo(resposta) {
    try {
      return await resposta.json();
    } catch {
      return null;
    }
  }

  function criar({ buscar = (...pedido) => globalThis.fetch(...pedido), endereco = ENDERECO_DO_WORKER } = {}) {
    async function enviar(corpo) {
      try {
        const resposta = await buscar(`${endereco}${CAMINHO}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'omit',
          body: JSON.stringify(corpo),
          signal: AbortSignal.timeout(PRAZO_MS),
        });
        return daResposta(resposta.status, await lerOCorpo(resposta));
      } catch {
        return { resultado: RESULTADO.INDISPONIVEL };
      }
    }

    return { enviar };
  }

  raiz.RelatoEnvio = Object.freeze({ ENDERECO_DO_WORKER, CAMINHO, RESULTADO, daResposta, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
