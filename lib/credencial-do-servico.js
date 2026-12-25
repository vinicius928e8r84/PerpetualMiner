'use strict';

(function (raiz) {
  const ENDERECO_DO_SERVICO = null;
  const CAMINHO = '/credencial';
  const PRAZO_MS = 15000;
  const FORMATO_DA_CREDENCIAL = /^pm_[0-9a-f]{64}$/;
  const FORMATO_DO_TOKEN = /^\S+$/;

  const RESULTADO = Object.freeze({ PRONTA: 'pronta', REVOGADA: 'revogada', RECUSADA: 'recusada', DESLIGADO: 'desligado', INDISPONIVEL: 'indisponivel' });

  const CRIADA = 201;
  const SEM_CONTEUDO = 204;
  const SEM_CREDENCIAL = 401;
  const FORA_DO_AR = 503;
  const SEM_RESPOSTA = Object.freeze({ status: 0, corpo: null });

  const casa = (formato, valor) => typeof valor === 'string' && formato.test(valor);
  const estaDesligado = ({ status, corpo }) => status === FORA_DO_AR && corpo?.erro === 'desligado';

  function recusaDe(resposta) {
    if (resposta.status === SEM_CREDENCIAL) return { resultado: RESULTADO.RECUSADA };
    return { resultado: estaDesligado(resposta) ? RESULTADO.DESLIGADO : RESULTADO.INDISPONIVEL };
  }

  function daTroca(resposta) {
    const credencial = resposta.corpo?.credencial;
    const pronta = resposta.status === CRIADA && casa(FORMATO_DA_CREDENCIAL, credencial);
    return pronta ? { resultado: RESULTADO.PRONTA, credencial } : recusaDe(resposta);
  }

  const daRevogacao = resposta => (resposta.status === SEM_CONTEUDO ? { resultado: RESULTADO.REVOGADA } : recusaDe(resposta));

  async function lerOCorpo(resposta) {
    try {
      return await resposta.json();
    } catch {
      return null;
    }
  }

  function criar({ buscar = (...pedido) => globalThis.fetch(...pedido), endereco = ENDERECO_DO_SERVICO } = {}) {
    async function pedir(metodo, portador) {
      try {
        const resposta = await buscar(`${endereco}${CAMINHO}`, {
          method: metodo,
          headers: { Authorization: `Bearer ${portador}` },
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(PRAZO_MS),
        });
        return { status: resposta.status, corpo: await lerOCorpo(resposta) };
      } catch {
        return SEM_RESPOSTA;
      }
    }

    async function trocar(token) {
      if (!endereco) return { resultado: RESULTADO.DESLIGADO };
      if (!casa(FORMATO_DO_TOKEN, token)) return { resultado: RESULTADO.RECUSADA };
      return daTroca(await pedir('POST', token));
    }

    async function revogar(credencial) {
      if (!endereco) return { resultado: RESULTADO.DESLIGADO };
      if (!casa(FORMATO_DA_CREDENCIAL, credencial)) return { resultado: RESULTADO.RECUSADA };
      return daRevogacao(await pedir('DELETE', credencial));
    }

    return { trocar, revogar };
  }

  raiz.CredencialDoServico = Object.freeze({ ENDERECO_DO_SERVICO, RESULTADO, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
