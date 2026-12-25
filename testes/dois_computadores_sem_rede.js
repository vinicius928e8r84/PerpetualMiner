'use strict';

const fs = require('fs');
const path = require('path');

const MAIOR_ID = path.join(__dirname, '../lib/maior-id.js');
if (fs.existsSync(MAIOR_ID)) require(MAIOR_ID);

const { criarSincronizacao, criarSessao, nuvemHttp } = require('../lib/sincronizacao.js');
const { criarFakeGoogle } = require('../e2e/fakes/google.js');
const { areaEmMemoria } = require('./area_em_memoria_do_sync.js');

const { Historico } = globalThis.PerpetualMiner;
const INICIO = Date.UTC(2026, 10, 18, 12);
const textos = frases => frases.map(f => f.texto).sort();

function buscarNo(google, rede) {
  return async (url, { method = 'GET', headers = {}, body } = {}) => {
    if (rede.falhaEm(`${method} ${new URL(url).pathname}`)) throw new TypeError('Failed to fetch');
    let resposta;
    await google.tratar({
      request: () => ({ url: () => url, method: () => method, headers: () => headers, postDataJSON: () => JSON.parse(body) }),
      fulfill: async recebida => { resposta = recebida; },
    });
    return { ok: resposta.status < 300, status: resposta.status, json: async () => JSON.parse(resposta.body) };
  };
}

function criarComputador(mundo, desvio) {
  const local = {};
  const sync = {};
  const historico = Historico.criar({ armazenamento: areaEmMemoria(local) });
  const agora = () => mundo.tempo + desvio;
  const pc = { local, sync, tela: [] };

  async function noMeuRelogio(fazer) {
    const relogioDoTeste = Date.now;
    Date.now = agora;
    try { return await fazer(); } finally { Date.now = relogioDoTeste; }
  }

  pc.entrar = uid => {
    const credenciais = { uid, idToken: 'inventado', expiresAt: Number.MAX_SAFE_INTEGER };
    pc.nuvem = nuvemHttp({ sessao: criarSessao({ credenciais }), buscar: buscarNo(mundo.google, mundo.rede) });
    pc.sincronizacao = criarSincronizacao({ nuvem: pc.nuvem, agora, armazenamento: { local: areaEmMemoria(local), sync: areaEmMemoria(sync) } });
  };
  pc.minerar = async texto => {
    const frase = await noMeuRelogio(() => historico.acrescentar({ texto, idioma: 'Inglês' }));
    await pc.nuvem.gravarFrase(frase).catch(() => {});
    return frase;
  };
  pc.abrir = async () => {
    const { frases, concluida } = await pc.sincronizacao.carregar();
    await concluida;
    pc.tela = frases;
  };
  pc.apagarTudo = async () => {
    const ids = pc.tela.map(f => f.id);
    const [, desfecho] = await Promise.all([historico.apagar(ids), pc.sincronizacao.apagarTudo(ids, agora())]);
    pc.tela = [];
    return desfecho;
  };
  pc.ve = () => ({ naTela: textos(pc.tela), nesteComputador: textos(local.frases || []) });
  pc.entrar('u1');
  return pc;
}

function doisComputadores({ desvioDoB = 0 } = {}) {
  const google = criarFakeGoogle();
  const rede = { falhaEm: () => false };
  const mundo = { google, rede, tempo: INICIO };
  const falhandoEm = async (falhaEm, fazer) => {
    rede.falhaEm = falhaEm;
    try { return await fazer(); } finally { rede.falhaEm = () => false; }
  };
  return {
    A: criarComputador(mundo, 0),
    B: criarComputador(mundo, desvioDoB),
    google,
    passar: tempo => { mundo.tempo += tempo; },
    naNuvem: () => textos(google.frasesDe('u1')),
    falhandoEm,
    semRede: fazer => falhandoEm(() => true, fazer),
  };
}

module.exports = { doisComputadores, textos };
