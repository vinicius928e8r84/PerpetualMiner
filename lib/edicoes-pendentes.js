'use strict';

(function (raiz) {
  const CHAVE = 'pm_edicoes_pendentes';
  const TRANCA = 'pm-edicoes-pendentes';
  const TRANCA_DA_FRASE = 'pm-gravar-frase-';

  const idDe = frase => String(frase.id);
  const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const naTranca = (nome, fazer) => globalThis.navigator.locks.request(nome, fazer);
  const escolher = (frase, campos) => Object.fromEntries(campos.map(campo => [campo, frase[campo]]));
  const semOsConfirmados = (campos, confirmados) =>
    Object.fromEntries(Object.entries(campos).filter(([campo, valor]) => !iguais(valor, confirmados[campo])));

  function criarGuarda({ local, uid }) {
    async function contaDasEdicoes() {
      return uid || (await local.get({ pm_migrated: '' })).pm_migrated;
    }

    async function ler() {
      const conta = await contaDasEdicoes();
      const { [CHAVE]: todas } = await local.get({ [CHAVE]: {} });
      return { conta, todas, daConta: todas[conta] || {} };
    }

    const mudar = trocar => naTranca(TRANCA, async () => {
      const { conta, todas, daConta } = await ler();
      if (!conta) return;
      const nova = trocar(daConta);
      if (!iguais(nova, daConta)) await local.set({ [CHAVE]: { ...todas, [conta]: nova } });
    });

    return {
      ler: async () => (await ler()).daConta,
      juntar: (id, campos) => mudar(edicoes => ({ ...edicoes, [id]: { ...edicoes[id], ...campos } })),
      confirmar: (id, confirmados) => mudar(({ [id]: campos = {}, ...outras }) => {
        const faltam = semOsConfirmados(campos, confirmados);
        return Object.keys(faltam).length ? { ...outras, [id]: faltam } : outras;
      }),
      descartar: ids => mudar(edicoes => {
        const saem = new Set(ids.map(String));
        return Object.fromEntries(Object.entries(edicoes).filter(([id]) => !saem.has(id)));
      }),
    };
  }

  function comEdicoesPendentes({ sincronizacao, nuvem, local, aviso }) {
    const guarda = criarGuarda({ local, uid: nuvem?.uid });
    const cargas = new Set();

    const descartar = ids => guarda.descartar(ids).catch(erro => aviso('descartar a edição pendente falhou', erro));

    async function descartarEnquanto(ids, apagando) {
      const [resultado] = await Promise.all([apagando, descartar(ids)]);
      return resultado;
    }

    const enviar = frase => naTranca(TRANCA_DA_FRASE + idDe(frase), async () => {
      const { [idDe(frase)]: campos } = await guarda.ler();
      if (!campos) return;
      await nuvem.gravarFrase({ ...frase, ...campos }, Object.keys(campos));
      await guarda.confirmar(idDe(frase), campos);
    });

    async function salvarEdicao(frase, nomes) {
      const campos = escolher(frase, nomes);
      cargas.forEach(carga => carga.set(idDe(frase), { ...carga.get(idDe(frase)), ...campos }));
      const guardou = await guarda.juntar(idDe(frase), campos).then(() => true, erro => {
        aviso('guardar a edição pendente falhou', erro);
        return false;
      });
      if (!nuvem) return;
      if (guardou) await enviar(frase);
      else await nuvem.gravarFrase(frase, nomes);
    }

    async function subirPendentes(frases) {
      const resultados = await Promise.allSettled(frases.map(enviar));
      return resultados.find(r => r.status === 'rejected')?.reason || null;
    }

    async function carregar(opcoes) {
      const feitasNaCarga = new Map();
      cargas.add(feitasNaCarga);
      try {
        const pendentes = await guarda.ler();
        const carga = await sincronizacao.carregar(opcoes);
        await descartar([...carga.tombstones]);
        const comEdicao = frase => ({ ...frase, ...pendentes[idDe(frase)], ...feitasNaCarga.get(idDe(frase)) });
        const frases = carga.frases.map(comEdicao);
        return { ...carga, frases, edicoes: subirPendentes(frases.filter(frase => pendentes[idDe(frase)])) };
      } finally {
        cargas.delete(feitasNaCarga);
      }
    }

    async function faltamNaNuvem(frases) {
      const jaEstiveram = await raiz.JaNaNuvem.criar({ local, uid: nuvem.uid, aviso }).ler();
      const naNuvem = new Set((await nuvem.listarFrases()).map(idDe));
      return frases.filter(frase => !naNuvem.has(idDe(frase)) && !jaEstiveram.has(idDe(frase)));
    }

    return {
      ...sincronizacao,
      carregar,
      salvarEdicao,
      faltamNaNuvem,
      apagar: ids => descartarEnquanto(ids, sincronizacao.apagar(ids)),
      apagarTudo: (ids, em) => descartarEnquanto(ids, sincronizacao.apagarTudo(ids, em)),
    };
  }

  raiz.EdicoesPendentes = { comEdicoesPendentes };
  if (typeof module !== 'undefined') module.exports = raiz.EdicoesPendentes;
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
