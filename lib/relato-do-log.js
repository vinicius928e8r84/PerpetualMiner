'use strict';

(function (raiz) {
  const { FiltroDoRelato } = raiz;

  const ACOES = /^(?:MINERAR|ENVIAR_AO_ANKI|LER_FOTO) (?:ok|falhou)$/;
  const CODIGO_DA_VOZ = /^[A-Z]{3}-\d{1,3}$/;

  const segundosDesde = (agora, quando) => Math.max(0, Math.round((agora - quando) / 1000));

  const VALIDADORES = Object.freeze({
    tela: (codigo, areas) => areas.includes(codigo),
    mensagem: codigo => CODIGO_DA_VOZ.test(codigo),
    acao: codigo => ACOES.test(codigo),
  });

  const passoDaLista = (passo, areas) => Boolean(VALIDADORES[passo.tipo]?.(passo.codigo, areas));

  function daTrilha(trilha, { agora, areas }) {
    return trilha.filter(passo => passoDaLista(passo, areas))
      .map(({ tipo, codigo, quando }) => ({ haSegundos: segundosDesde(agora, quando), tipo, codigo }));
  }

  function doAnel(erros, agora) {
    return erros.map(({ id, contexto, nome, arquivo, linha, vezes, quando }) => (
      { id, contexto, nome, arquivo, linha, vezes, haSegundos: segundosDesde(agora, quando) }));
  }

  function publicoDoLog(log, { agora, areas }) {
    const { erros = [], trilha = [] } = log ?? {};
    return { erros: doAnel(erros, agora), ultimoErro: erros.at(-1)?.id ?? null, trilha: daTrilha(trilha, { agora, areas }) };
  }

  function privadoDoLog(log) {
    const { erros = [] } = log ?? {};
    return { mensagens: erros.map(({ id, mensagem }) => ({ id, mensagem: FiltroDoRelato.filtrar(mensagem).texto })) };
  }

  raiz.RelatoDoLog = Object.freeze({ publicoDoLog, privadoDoLog });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
