'use strict';

(function (raiz) {
  const CHAVE = 'pm_apagar_tudo';

  function criar({ local, uid }) {
    const gravar = (dona, ids) => local.set({ [CHAVE]: { uid: dona, ids: [...new Set(ids.map(String))] } });

    async function traduzirOAntigo() {
      const { [CHAVE]: pedido, pm_deleted_ids: apagadas, pm_listas_pendentes_uid: donaDaLista } =
        await local.get({ [CHAVE]: null, pm_deleted_ids: [], pm_listas_pendentes_uid: null });
      if (!pedido || pedido.ids) return;
      const eDaMesmaConta = !donaDaLista || donaDaLista === pedido.uid;
      await gravar(pedido.uid, eDaMesmaConta ? apagadas : []);
    }

    async function ler() {
      const { [CHAVE]: pedido } = await local.get({ [CHAVE]: null });
      return pedido?.uid === uid ? new Set(pedido.ids) : null;
    }

    const juntar = async ids => gravar(uid, [...(await ler() || []), ...ids]);
    const esquecer = () => local.remove(CHAVE);

    return { traduzirOAntigo, ler, juntar, esquecer };
  }

  raiz.PedidoDeApagarTudo = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
