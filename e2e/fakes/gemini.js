'use strict';

const { responderJson } = require('./http');

const SENTINEL_VAZIO = 'NENHUM_TRECHO';
const pedidoCancelado = () => {};

const LISTA_DE_MODELOS = /^\/v1beta\/models$/;
const CHAVE_NAO_VALE = { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } };

function criarFakeGemini() {
  const fila = [];
  const chamadas = [];
  const conferencias = [];
  const filaDaConferencia = [];
  const recusadas = new Set();

  function imagemDoPedido(pedido) {
    const corpo = pedido.postDataJSON() || {};
    return corpo.contents?.[0]?.parts?.find(parte => parte.inlineData)?.inlineData;
  }

  function registrarChamada(pedido) {
    chamadas.push({
      chave: pedido.headers()['x-goog-api-key'] ?? null,
      url: pedido.url(),
      mimeType: imagemDoPedido(pedido)?.mimeType ?? null,
    });
  }

  async function responderDepoisDaEspera(route, { espera, respondida, resposta }) {
    await espera;
    await responder(route, resposta).catch(pedidoCancelado);
    respondida();
  }

  function conferir(route) {
    const chave = route.request().headers()['x-goog-api-key'] ?? null;
    conferencias.push({ chave, url: route.request().url() });
    const combinada = filaDaConferencia.shift();
    if (combinada?.semRede) return route.abort('internetdisconnected');
    if (combinada) return responderJson(route, combinada.status, { error: { message: 'erro simulado' } });
    if (recusadas.has(chave)) return responderJson(route, 400, CHAVE_NAO_VALE);
    return responderJson(route, 200, { models: [{ name: 'models/gemini-3-flash-preview' }] });
  }

  const ehConferencia = pedido => pedido.method() === 'GET' && LISTA_DE_MODELOS.test(new URL(pedido.url()).pathname);

  async function tratar(route) {
    if (ehConferencia(route.request())) return conferir(route);
    registrarChamada(route.request());
    const resposta = fila.length ? fila.shift() : [];
    if (resposta.espera) return responderDepoisDaEspera(route, resposta);
    return responder(route, resposta);
  }

  function responder(route, resposta) {
    if (resposta.semRede) return route.abort('internetdisconnected');
    if (resposta.bloqueada) {
      return responderJson(route, 200, { promptFeedback: { blockReason: resposta.bloqueada } });
    }
    if (!Array.isArray(resposta)) {
      return responderJson(route, resposta.status, { error: { message: resposta.mensagem } });
    }
    const texto = resposta.length ? resposta.join('\n') : SENTINEL_VAZIO;
    return responderJson(route, 200, { candidates: [{ content: { parts: [{ text: texto }] } }] });
  }

  return {
    padrao: /^https:\/\/generativelanguage\.googleapis\.com\//,
    tratar,
    chamadas,
    conferencias,
    recusarChave(chave) { recusadas.add(chave); },
    falharAConferencia(status = 503) { filaDaConferencia.push({ status }); },
    conferenciaSemRede() { filaDaConferencia.push({ semRede: true }); },
    responderFrases(frases) { fila.push(frases); },
    falhar(status = 500, mensagem = 'erro simulado') { fila.push({ status, mensagem }); },
    ficarSemRede() { fila.push({ semRede: true }); },
    bloquear(motivo = 'OTHER') { fila.push({ bloqueada: motivo }); },
    segurarFrases(frases) {
      let soltar;
      let respondida;
      const espera = new Promise(resolve => { soltar = resolve; });
      const saiu = new Promise(resolve => { respondida = resolve; });
      fila.push({ espera, respondida, resposta: frases });
      return () => {
        soltar();
        return saiu;
      };
    },
  };
}

module.exports = { criarFakeGemini };
