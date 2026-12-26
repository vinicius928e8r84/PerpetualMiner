'use strict';

(function (raiz) {
  const CHAVE = 'pm_maior_id';
  const CHAVE_DA_CONTA = 'pm_maior_id_conta';
  const APAGADAS_DAQUI = { pm_deleted_ids: [], pm_tombstone_pendente: [], pm_apagar_tudo: null };
  const FOLGA_ENTRE_COMPUTADORES = 60 * 1000;

  const maiorEntre = (ids, piso = 0) => ids.reduce((maior, id) => Math.max(maior, Number(id) || 0), piso);
  const maiorDasFrases = (frases, piso) => maiorEntre(frases.map(frase => frase.id), piso);

  function pisoDasApagadas(ids) {
    const maior = maiorEntre(ids);
    return maior <= Date.now() ? maior : maior + Math.floor(Math.random() * FOLGA_ENTRE_COMPUTADORES);
  }

  async function apagadasNoSync() {
    const prefixo = raiz.ListasPendentes.PREFIXO_DO_TOMBSTONE;
    const itens = await globalThis.chrome?.storage?.sync?.get(null).catch(() => ({}));
    return Object.keys(itens || {}).filter(chave => chave.startsWith(prefixo)).map(chave => chave.slice(prefixo.length));
  }

  async function lerPiso(armazenamento, guardado) {
    if (guardado !== null) return guardado;
    const { pm_apagar_tudo: pendente, ...listas } = await armazenamento.get(APAGADAS_DAQUI);
    return pisoDasApagadas([...Object.values(listas).flat(), pendente?.ate, ...await apagadasNoSync()]);
  }

  const naTranca = fazer => globalThis.navigator.locks.request(raiz.Historico.TRANCA, fazer);

  async function pisoGuardado(armazenamento) {
    const { [CHAVE]: guardado } = await armazenamento.get({ [CHAVE]: null });
    return lerPiso(armazenamento, guardado);
  }

  const passarDe = (armazenamento, id) => naTranca(async () => {
    const guardado = await pisoGuardado(armazenamento);
    const piso = id > guardado ? pisoDasApagadas([id]) : guardado;
    await armazenamento.set({ [CHAVE]: piso });
  });

  async function aprenderDaConta({ armazenamento, uid, apagadas }) {
    const conta = await armazenamento.get({ [CHAVE_DA_CONTA]: null });
    if (conta[CHAVE_DA_CONTA] === uid) return;
    await naTranca(async () => {
      const piso = await pisoGuardado(armazenamento);
      const daConta = maiorEntre(apagadas) > piso ? pisoDasApagadas(apagadas) : piso;
      await armazenamento.set({ [CHAVE]: daConta, [CHAVE_DA_CONTA]: uid });
    });
  }

  raiz.MaiorId = Object.freeze({ CHAVE, maiorDasFrases, lerPiso, passarDe, aprenderDaConta });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
