'use strict';

(function (raiz) {
  const CHAVE = 'pm_relatos_guardados';
  const ALARME = 'pm-relatos-guardados';
  const TRANCA = 'pm-relatos-guardados';
  const PERIODO_EM_MINUTOS = 15;
  const ESPERA_SEM_PRAZO_S = 15 * 60;
  const ESPERA_MAXIMA_S = 24 * 60 * 60;
  const LIMITE_DA_FILA = 20;

  const MENSAGEM = Object.freeze({ ENVIAR: 'RELATO_ENVIAR', TENTAR_AGORA: 'RELATOS_TENTAR_AGORA' });
  const { RESULTADO } = raiz.RelatoEnvio;
  const GUARDADO = 'guardado';

  const FILA_VAZIA = Object.freeze({ relatos: Object.freeze([]), esperarAte: null });

  const eObjeto = valor => typeof valor === 'object' && valor !== null && !Array.isArray(valor);
  const eRelatoGuardado = item => eObjeto(item) && typeof item.id === 'string' && eObjeto(item.corpo);

  function daFila(valor) {
    if (!eObjeto(valor) || !Array.isArray(valor.relatos)) return FILA_VAZIA;
    return { relatos: valor.relatos.filter(eRelatoGuardado), esperarAte: Number.isFinite(valor.esperarAte) ? valor.esperarAte : null };
  }

  const quantos = valor => daFila(valor).relatos.length;

  const SAI_DA_FILA = new Set([RESULTADO.ENVIADO, RESULTADO.EM_REVISAO, RESULTADO.RECUSADO]);

  function criar({ armazenamento, enviar, tranca, agora = () => Date.now(), novoId = () => globalThis.crypto.randomUUID() }) {
    const ler = async () => daFila((await armazenamento.get({ [CHAVE]: null }))[CHAVE]);
    const gravar = fila => armazenamento.set({ [CHAVE]: fila });

    const esperaDoLimite = resposta => agora() + Math.min(resposta.tentarDepoisDe ?? ESPERA_SEM_PRAZO_S, ESPERA_MAXIMA_S) * 1000;

    async function esperar(fila, resposta) {
      const esperarAte = resposta.resultado === RESULTADO.LIMITE ? esperaDoLimite(resposta) : null;
      if (esperarAte !== fila.esperarAte) await gravar({ relatos: fila.relatos, esperarAte });
    }

    async function esvaziar() {
      const saidos = new Map();
      let fila = await ler();
      if (fila.esperarAte !== null && agora() < fila.esperarAte) return saidos;
      while (fila.relatos.length) {
        const [primeiro, ...resto] = fila.relatos;
        const resposta = await enviar(primeiro.corpo);
        if (SAI_DA_FILA.has(resposta.resultado)) {
          saidos.set(primeiro.id, resposta);
          fila = { relatos: resto, esperarAte: null };
          await gravar(fila);
        } else {
          await esperar(fila, resposta);
          break;
        }
      }
      return saidos;
    }

    async function guardarEEnviar(corpo, aoEntrar = () => {}) {
      const fila = await ler();
      const id = novoId();
      await gravar({ relatos: [...fila.relatos, { id, corpo }].slice(-LIMITE_DA_FILA), esperarAte: fila.esperarAte });
      aoEntrar();
      const saido = (await esvaziar()).get(id);
      return saido ?? { resultado: GUARDADO, esperarAte: (await ler()).esperarAte };
    }

    async function prazoVigente() {
      try {
        const { esperarAte } = await ler();
        return esperarAte > agora() ? esperarAte : null;
      } catch {
        return null;
      }
    }

    async function enfileirarOuEnviar(corpo, enviarDireto) {
      let entrou = false;
      try {
        return await tranca.request(TRANCA, () => guardarEEnviar(corpo, () => { entrou = true; }));
      } catch {
        return entrou ? { resultado: GUARDADO, esperarAte: await prazoVigente() } : enviarDireto(corpo);
      }
    }

    return {
      enfileirar: corpo => tranca.request(TRANCA, () => guardarEEnviar(corpo)),
      enfileirarOuEnviar,
      tentarAgora: async () => { await tranca.request(TRANCA, esvaziar); },
    };
  }

  const respostaDoPedido = (promessa, responder) => promessa
    .then(valor => responder({ ok: true, ...valor }))
    .catch(() => responder({ ok: false }));

  function atenderOsPedidos(fila) {
    return (pedido, remetente, responder) => {
      if (pedido.type === MENSAGEM.ENVIAR && eObjeto(pedido.relato)) {
        respostaDoPedido(fila.enfileirar(pedido.relato).then(desfecho => ({ desfecho })), responder);
      } else if (pedido.type === MENSAGEM.TENTAR_AGORA) {
        respostaDoPedido(fila.tentarAgora().then(() => ({})), responder);
      } else {
        return undefined;
      }
      return true;
    };
  }

  function ligarOAlarme(chrome, fila) {
    async function cuidarDoAlarme() {
      if (!quantos((await chrome.storage.local.get({ [CHAVE]: null }))[CHAVE])) return chrome.alarms.clear(ALARME);
      if (await chrome.alarms.get(ALARME)) return undefined;
      return chrome.alarms.create(ALARME, { periodInMinutes: PERIODO_EM_MINUTOS, delayInMinutes: PERIODO_EM_MINUTOS });
    }

    const tentarEmSegundoPlano = () => fila.tentarAgora().catch(() => {}).then(cuidarDoAlarme);
    const mudouAFila = (mudancas, area) => area === 'local' && CHAVE in mudancas;
    chrome.alarms.onAlarm.addListener(alarme => { if (alarme.name === ALARME) tentarEmSegundoPlano(); });
    chrome.runtime.onStartup.addListener(tentarEmSegundoPlano);
    chrome.storage.onChanged.addListener((mudancas, area) => { if (mudouAFila(mudancas, area)) cuidarDoAlarme(); });
    cuidarDoAlarme();
  }

  function ligar({ chrome, enviar = raiz.RelatoEnvio.criar().enviar, tranca = navigator.locks }) {
    const fila = criar({ armazenamento: chrome.storage.local, enviar, tranca });
    ligarOAlarme(chrome, fila);
    return { atender: atenderOsPedidos(fila), enfileirarOuEnviar: fila.enfileirarOuEnviar };
  }

  raiz.RelatoFila = Object.freeze({ CHAVE, ALARME, MENSAGEM, GUARDADO, LIMITE_DA_FILA, quantos, criar, ligar });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
