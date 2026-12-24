'use strict';

(function (raiz) {
  const SEM_FALHA = null;
  const noLimiteDoPlano = (envio, estado) => estado?.waiting?.reason === 'plan_limit' && !raiz.DesfechoDoEnvio.de(envio, estado).terminou;

  function criar({ conversa, abridor, avisar, usarAChaveDe }) {
    const escolheram = new Set();
    const naoDeu = new Set();
    const pedindoAChave = new Set();
    const abrindo = new Set();
    const naoAbriu = new Map();
    const abrindoOPerfil = new Set();
    const falhasDoPerfil = new Set();

    function falhaDe(resposta) {
      const { desfecho, motivo, passos = [] } = resposta;
      const fala = abridor.falaDoDesfecho(resposta);
      const FALHA_DO_DESFECHO = new Map([
        [abridor.DESFECHO.ABERTO, () => SEM_FALHA],
        [abridor.DESFECHO.RESPONDEU, () => SEM_FALHA],
        [abridor.DESFECHO.NAO_ABRIU, resposta => ({ causa: abridor.causaDoAbridor(resposta) })],
        [abridor.DESFECHO.SEM_RESPOSTA, () => ({ causa: 'abridor · sem resposta da Conexão no prazo' })],
      ]);
      if (FALHA_DO_DESFECHO.has(desfecho)) return FALHA_DO_DESFECHO.get(desfecho)(resposta);
      const causa = ['abridor', desfecho, motivo].filter(Boolean).join(' · ');
      return { causa: [causa, ...passos].join('\n'), ...(fala && { fala: { texto: fala.texto, acao: fala.acao, toString: () => fala.texto } }) };
    }

    function de(jobId) {
      return Object.freeze({
        escolheuAChave: escolheram.has(jobId),
        naoDeuAChave: naoDeu.has(jobId),
        pedindoAChave: pedindoAChave.has(jobId),
        abrindoOAnki: abrindo.has(jobId),
        naoAbriu: naoAbriu.get(jobId) || null,
        abrindoOPerfil: abrindoOPerfil.has(jobId),
        falhouOPerfil: falhasDoPerfil.has(jobId),
      });
    }

    function aoLer(envio, estado) {
      if (!noLimiteDoPlano(envio, estado)) escolheram.delete(envio.jobId);
    }

    function soltar(jobId) {
      for (const conjunto of [escolheram, naoDeu, pedindoAChave, abrindo, abrindoOPerfil, falhasDoPerfil]) conjunto.delete(jobId);
      naoAbriu.delete(jobId);
    }

    function soltarTodas() {
      for (const conjunto of [escolheram, naoDeu, pedindoAChave, abrindo, abrindoOPerfil, falhasDoPerfil]) conjunto.clear();
      naoAbriu.clear();
    }

    async function usarAChave(envio) {
      const { jobId } = envio;
      if (pedindoAChave.has(jobId)) return undefined;
      pedindoAChave.add(jobId);
      naoDeu.delete(jobId);
      const desfecho = await usarAChaveDe(envio);
      if (desfecho.ok) escolheram.add(jobId);
      else if (!desfecho.semChave) naoDeu.add(jobId);
      pedindoAChave.delete(jobId);
      avisar();
      return desfecho;
    }

    async function abrirOAnki(envio) {
      const { jobId } = envio;
      if (abrindo.has(jobId)) return null;
      abrindo.add(jobId);
      naoAbriu.delete(jobId);
      const aberto = abridor.abrirEEsperar();
      avisar();
      let sucesso = null;
      try {
        const resposta = await aberto;
        const fala = abridor.falaDoDesfecho(resposta);
        if (fala?.sucesso) sucesso = fala.texto;
        else {
          const falha = falhaDe(resposta);
          if (falha) naoAbriu.set(jobId, falha);
        }
      } catch (erro) {
        naoAbriu.set(jobId, { causa: `abridor · ${erro.message || erro}` });
      } finally {
        abrindo.delete(jobId);
        avisar();
      }
      return sucesso;
    }

    async function abrirOPerfil(envio) {
      const { jobId } = envio;
      if (abrindoOPerfil.has(jobId)) return;
      abrindoOPerfil.add(jobId);
      const desfecho = await conversa.pedir(raiz.PedidoAoAnki.abrirOPerfilMarcado());
      falhasDoPerfil[desfecho.ok ? 'delete' : 'add'](jobId);
      abrindoOPerfil.delete(jobId);
    }

    return Object.freeze({ de, aoLer, soltar, soltarTodas, usarAChave, abrirOAnki, abrirOPerfil });
  }

  raiz.EsperaDaRemessa = Object.freeze({ criar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
