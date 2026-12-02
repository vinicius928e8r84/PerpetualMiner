'use strict';

(function (raiz) {
  const CHAVE_DA_INSTALACAO = 'pm_instalacao';
  const CHAVE_DO_CONSENTIMENTO = 'pm_relato_consentido';
  const TRANCA = 'pm-instalacao';
  const FORMA_DO_IDENTIFICADOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  const identificadorValido = valor => typeof valor === 'string' && FORMA_DO_IDENTIFICADOR.test(valor);

  function criar(storage, { tranca = navigator.locks, novoId = () => globalThis.crypto.randomUUID() } = {}) {
    async function instalacao() {
      return tranca.request(TRANCA, async () => {
        const gravado = (await storage.get({ [CHAVE_DA_INSTALACAO]: null }))[CHAVE_DA_INSTALACAO];
        if (identificadorValido(gravado)) return gravado;
        const novo = novoId();
        await storage.set({ [CHAVE_DA_INSTALACAO]: novo });
        return novo;
      });
    }

    async function consentiu() {
      return (await storage.get({ [CHAVE_DO_CONSENTIMENTO]: false }))[CHAVE_DO_CONSENTIMENTO] === true;
    }

    const consentir = () => storage.set({ [CHAVE_DO_CONSENTIMENTO]: true });

    return { instalacao, consentiu, consentir };
  }

  raiz.RelatoGravado = Object.freeze({ CHAVE_DA_INSTALACAO, CHAVE_DO_CONSENTIMENTO, identificadorValido, criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
