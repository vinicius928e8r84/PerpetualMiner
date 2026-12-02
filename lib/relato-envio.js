'use strict';

(function (raiz) {
  const ENDERECO_DO_WORKER = 'https://relatos.perpetualminer.example';
  const CAMINHO = '/relatos';
  const PRAZO_MS = 15000;
  const CASA_DAS_ISSUES = 'https://github.com/';

  const RESULTADO = Object.freeze({ ENVIADO: 'enviado', EM_REVISAO: 'emRevisao', RECUSADO: 'recusado', LIMITE: 'limite', INDISPONIVEL: 'indisponivel' });

  const linkDaIssue = corpo => (typeof corpo?.url === 'string' && corpo.url.startsWith(CASA_DAS_ISSUES) ? corpo.url : null);
  const segundosDeEspera = corpo => (Number.isFinite(corpo?.tentarDepoisDe) ? corpo.tentarDepoisDe : null);

  const CRIADO = 201;
  const JA_EXISTIA = 200;
  const EM_REVISAO = 202;
  const FORMATO = 400;
  const LIMITE = 429;

  const DESFECHOS = new Map([
    [CRIADO, corpo => ({ resultado: RESULTADO.ENVIADO, url: linkDaIssue(corpo), repetido: false })],
    [JA_EXISTIA, corpo => (corpo?.repetido === true ? { resultado: RESULTADO.ENVIADO, url: linkDaIssue(corpo), repetido: true } : null)],
    [EM_REVISAO, corpo => (corpo?.emRevisao === true ? { resultado: RESULTADO.EM_REVISAO } : null)],
    [FORMATO, () => ({ resultado: RESULTADO.RECUSADO })],
    [LIMITE, corpo => ({ resultado: RESULTADO.LIMITE, tentarDepoisDe: segundosDeEspera(corpo) })],
  ]);

  const daResposta = (status, corpo) => DESFECHOS.get(status)?.(corpo) ?? { resultado: RESULTADO.INDISPONIVEL };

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
