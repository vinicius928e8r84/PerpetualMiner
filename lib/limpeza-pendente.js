'use strict';

(function (raiz) {
  const TRANCA = 'pm-limpeza-pendente';

  function criar({ armazenamento, conversa }) {
    const gravado = raiz.EnvioGravado.criar(armazenamento);

    async function limparOMarcado() {
      if (!(await gravado.ler())?.apagarFrases) return null;
      const pedido = raiz.PedidoAoAnki.apagarFrasesDosEnvios();
      const desfecho = await conversa.pedir(pedido);
      if (!desfecho.ok) return { ...desfecho, caminho: pedido.caminho };
      await gravado.mudar(raiz.EnvioGravado.EVENTO.CONFIRMOU);
      return null;
    }

    const falhaAoLimpar = () => globalThis.navigator.locks.request(TRANCA, limparOMarcado);
    const limpar = async () => !await falhaAoLimpar();
    const depoisDeLimpar = async criarOEnvio => await falhaAoLimpar() ?? criarOEnvio();

    return Object.freeze({ limpar, depoisDeLimpar });
  }

  raiz.LimpezaPendente = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
