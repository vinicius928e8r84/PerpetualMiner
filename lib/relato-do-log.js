'use strict';

(function (raiz) {
  const { FiltroDoRelato } = raiz;

  const ACOES = /^(MINERAR|ENVIAR_AO_ANKI|LER_FOTO|CAPTURAR_TELA) (ok|falhou)$/;
  const CODIGO_DA_VOZ = /^[A-Z]{3}-\d{1,3}$/;
  const UM_DIA_EM_SEGUNDOS = 86400;

  const segundosDesde = (agora, quando) => Math.min(UM_DIA_EM_SEGUNDOS, Math.max(0, Math.round((agora - quando) / 1000)));
  const aoMinuto = momento => `${new Date(momento).toISOString().slice(0, 16)}Z`;

  const VALIDADORES = Object.freeze({
    tela: (codigo, areas) => areas.includes(codigo),
    mensagem: codigo => CODIGO_DA_VOZ.test(codigo),
    acao: codigo => ACOES.test(codigo),
  });

  const passoDaLista = (passo, areas) => Boolean(VALIDADORES[passo.tipo]?.(passo.codigo, areas));

  function passoDoRelato({ tipo, codigo, quando }, agora) {
    const [nome, resultado] = tipo === 'acao' ? ACOES.exec(codigo).slice(1) : [codigo];
    return { ha: segundosDesde(agora, quando), tipo, codigo: nome, resultado };
  }

  function daTrilha(trilha, { agora, areas }) {
    return trilha.filter(passo => passoDaLista(passo, areas)).map(passo => passoDoRelato(passo, agora));
  }

  const aconteceuAntesDoClique = (quando, cliqueEm) => !Number.isFinite(cliqueEm) || quando < cliqueEm;

  function doAnel(erros, cliqueEm) {
    return erros.map(({ contexto, nome, arquivo, linha, vezes, quando }) => (
      { contexto, nome, arquivo: arquivo ?? undefined, linha: linha ?? undefined, vezes, quando: aoMinuto(quando), fundo: aconteceuAntesDoClique(quando, cliqueEm) }));
  }

  function publicoDoLog(log, { agora, areas, cliqueEm }) {
    const { erros = [], trilha = [] } = log ?? {};
    return { erros: doAnel(erros, cliqueEm), idDoUltimoErro: erros.at(-1)?.id, trilha: daTrilha(trilha, { agora, areas }) };
  }

  function privadoDoLog(log) {
    const { erros = [] } = log ?? {};
    return { mensagensDosErros: erros.map(({ mensagem }) => FiltroDoRelato.filtrar(mensagem).texto) };
  }

  raiz.RelatoDoLog = Object.freeze({ publicoDoLog, privadoDoLog });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
