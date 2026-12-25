'use strict';

(function (raiz) {
  const CHAVE = 'pm_edicoes_pendentes';
  const TRANCA = 'pm-edicoes-pendentes';
  const TRANCA_DA_FRASE = 'pm-gravar-frase-';

  const idDe = frase => String(frase.id);
  const DE_QUEM_DEPENDE = { idioma: 'texto', keywords: 'texto', autoKeyword: 'texto', streaming: 'contexto' };

  const ehMapa = valor => Object.prototype.toString.call(valor) === '[object Object]';
  const emOrdem = (_, valor) => (ehMapa(valor) ? Object.fromEntries(Object.entries(valor).sort()) : valor);
  const comoTexto = valor => JSON.stringify(valor ?? null, emOrdem);
  const iguais = (a, b) => comoTexto(a) === comoTexto(b);
  const naTranca = (nome, fazer) => globalThis.navigator.locks.request(nome, fazer);
  const escolher = (frase, campos) => Object.fromEntries(campos.map(campo => [campo, frase[campo]]));
  const filtrar = (edicoes, fica) => Object.fromEntries(Object.entries(edicoes).filter(([campo, edicao]) => fica(campo, edicao)));
  const valoresDe = (edicoes = {}) => Object.fromEntries(Object.entries(edicoes).map(([campo, { valor }]) => [campo, valor]));

  function juntarEdicao(anterior, { valor, antes, em }) {
    const jaTeve = anterior ? [...anterior.jaTeve, anterior.valor] : [];
    return { valor, em, jaTeve: jaTeve.some(v => iguais(v, antes)) ? jaTeve : [...jaTeve, antes ?? null] };
  }

  const outroComputadorMudouDepois = ({ valor, jaTeve, em }, naNuvem, gravadaEm) =>
    gravadaEm > em && ![valor, ...jaTeve].some(v => iguais(v, naNuvem));

  function vencidasPelaNuvem(edicoes, { frase, gravadaEm }) {
    const quemDecide = campo => (edicoes[DE_QUEM_DEPENDE[campo]] ? DE_QUEM_DEPENDE[campo] : campo);
    return filtrar(edicoes, campo => {
      const decide = quemDecide(campo);
      return outroComputadorMudouDepois(edicoes[decide], frase[decide], gravadaEm);
    });
  }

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
      ler: () => naTranca(TRANCA, async () => (await ler()).daConta),
      juntar: (id, novas) => mudar(edicoes => {
        const daFrase = { ...edicoes[id] };
        for (const [campo, nova] of Object.entries(novas)) daFrase[campo] = juntarEdicao(daFrase[campo], nova);
        return { ...edicoes, [id]: daFrase };
      }),
      tirar: (id, resolvidas) => mudar(({ [id]: daFrase = {}, ...outras }) => {
        const faltam = filtrar(daFrase, (campo, edicao) => !iguais(edicao, resolvidas[campo]));
        return Object.keys(faltam).length ? { ...outras, [id]: faltam } : outras;
      }),
      descartar: ids => mudar(edicoes => {
        const saem = new Set(ids.map(String));
        return Object.fromEntries(Object.entries(edicoes).filter(([id]) => !saem.has(id)));
      }),
    };
  }

  function comEdicoesPendentes({ sincronizacao, nuvem, local, aviso, agora = Date.now }) {
    const guarda = criarGuarda({ local, uid: nuvem?.uid });
    const cargas = new Set();

    const descartar = ids => guarda.descartar(ids).catch(erro => aviso('descartar a edição pendente falhou', erro));

    async function descartarEnquanto(ids, apagando) {
      const [resultado] = await Promise.all([apagando, descartar(ids)]);
      return resultado;
    }

    async function semAsVencidas(id, edicoes) {
      const naNuvem = await nuvem.lerFrase(id);
      if (!naNuvem) return edicoes;
      const vencidas = vencidasPelaNuvem(edicoes, naNuvem);
      await guarda.tirar(id, vencidas);
      return filtrar(edicoes, campo => !vencidas[campo]);
    }

    const enviar = (frase, feitosAgora = []) => naTranca(TRANCA_DA_FRASE + idDe(frase), async () => {
      const id = idDe(frase);
      const { [id]: guardadas = {} } = await guarda.ler();
      const temAntiga = Object.keys(guardadas).some(campo => !feitosAgora.includes(campo));
      const edicoes = temAntiga ? await semAsVencidas(id, guardadas) : guardadas;
      const campos = valoresDe(edicoes);
      if (Object.keys(campos).length === 0) return;
      await nuvem.gravarFrase({ ...frase, ...campos }, Object.keys(campos));
      await guarda.tirar(id, edicoes);
    });

    async function salvarEdicao(frase, nomes, antes) {
      const campos = escolher(frase, nomes);
      const em = agora();
      const novas = Object.fromEntries(nomes.map(nome => [nome, { valor: campos[nome], antes: antes[nome], em }]));
      cargas.forEach(carga => carga.set(idDe(frase), { ...carga.get(idDe(frase)), ...campos }));
      const guardou = await guarda.juntar(idDe(frase), novas).then(() => true, erro => {
        aviso('guardar a edição pendente falhou', erro);
        return false;
      });
      if (!nuvem) return;
      if (guardou) await enviar(frase, nomes);
      else await nuvem.gravarFrase(frase, nomes);
    }

    async function subirPendentes(frases) {
      const resultados = await Promise.allSettled(frases.map(frase => enviar(frase)));
      return resultados.find(r => r.status === 'rejected')?.reason || null;
    }

    async function pendentesQueValem(frases, pendentes) {
      const conferir = async frase => {
        const edicoes = pendentes[idDe(frase)];
        const emDisputa = Object.keys(vencidasPelaNuvem(edicoes, { frase, gravadaEm: Infinity })).length > 0;
        return [idDe(frase), emDisputa ? await semAsVencidas(idDe(frase), edicoes) : edicoes];
      };
      return new Map(await Promise.all(frases.filter(frase => pendentes[idDe(frase)]).map(conferir)));
    }

    async function carregar(opcoes) {
      const feitasNaCarga = new Map();
      cargas.add(feitasNaCarga);
      try {
        const pendentes = await guarda.ler();
        const carga = await sincronizacao.carregar(opcoes);
        await descartar([...carga.tombstones]);
        const valem = await pendentesQueValem(carga.frases, pendentes);
        const comEdicao = frase => ({ ...frase, ...valoresDe(valem.get(idDe(frase))), ...feitasNaCarga.get(idDe(frase)) });
        const frases = carga.frases.map(comEdicao);
        return { ...carga, frases, edicoes: subirPendentes(frases.filter(frase => valem.has(idDe(frase)))) };
      } finally {
        cargas.delete(feitasNaCarga);
      }
    }

    async function faltamNaNuvem(frases) {
      const naNuvem = new Set((await nuvem.listarFrases()).map(idDe));
      return frases.filter(frase => !naNuvem.has(idDe(frase)));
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
