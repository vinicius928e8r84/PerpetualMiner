'use strict';

const { mock } = require('node:test');
const { criarFakeGoogle } = require('../e2e/fakes/google.js');
const { criarSincronizacao, criarSessao, nuvemHttp } = require('../lib/sincronizacao.js');
const { areaEmMemoria, clone } = require('./area_em_memoria_do_sync.js');

const { Historico } = globalThis.PerpetualMiner;

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const INICIO = Date.UTC(2026, 10, 18, 12);
const CONTA = 'u1';

const novaFrase = (id, texto) => ({ id, texto, data: '18/11/2026', streaming: 'netflix', idioma: 'Inglês' });
const textos = frases => frases.map(f => f.texto).sort();

function buscarNoGoogle(google, temRede) {
  return async (url, { method = 'GET', body }) => {
    if (!temRede()) throw new TypeError('Failed to fetch');
    let resposta;
    await google.tratar({
      request: () => ({ url: () => url, method: () => method, headers: () => ({}), postDataJSON: () => JSON.parse(body) }),
      fulfill: async recebida => { resposta = recebida; },
    });
    return { ok: resposta.status < 300, status: resposta.status, json: async () => JSON.parse(resposta.body) };
  };
}

function criarNuvem(google, temRede) {
  const sessao = criarSessao({ credenciais: { uid: CONTA, idToken: 'token', refreshToken: 'renova', expiresAt: Number.MAX_SAFE_INTEGER } });
  return nuvemHttp({ sessao, buscar: buscarNoGoogle(google, temRede) });
}

function criarComputador(mundo, { desvio = 0, local = {}, sync = {}, comConta = true } = {}) {
  const areas = { local: areaEmMemoria(local), sync: areaEmMemoria(sync) };
  const historico = Historico.criar({ armazenamento: areas.local });
  const nuvem = comConta ? mundo.nuvem : null;
  const sincronizacao = criarSincronizacao({ nuvem, armazenamento: areas, agora: () => Date.now() });
  const pc = { desvio, local, sync, tela: [] };

  pc.encherOArmazenamento = () => { areas.local.set = async () => { throw new Error('QUOTA_BYTES quota exceeded'); }; };

  const naVezDele = fazer => async (...argumentos) => {
    mundo.tempo += MINUTO;
    mock.method(Date, 'now', () => mundo.tempo + pc.desvio);
    globalThis.chrome = { storage: areas };
    try { return await fazer(...argumentos); } finally { mock.restoreAll(); }
  };

  pc.minerar = naVezDele(async texto => {
    const gravada = await historico.acrescentar(novaFrase(0, texto));
    await nuvem?.gravarFrase(gravada);
    return gravada;
  });
  pc.abrirOPainel = naVezDele(async () => {
    if (!nuvem) { pc.tela = clone(local.frases || []); return; }
    const { frases, concluida } = await sincronizacao.carregar();
    await concluida;
    pc.tela = clone(frases);
  });
  pc.apagar = naVezDele(async texto => {
    const { id } = pc.tela.find(f => f.texto === texto);
    await historico.apagar([id]);
    await sincronizacao.apagar([id]);
    return id;
  });
  pc.apagarTudo = naVezDele(async () => {
    const ids = pc.tela.map(f => f.id);
    await historico.apagar(ids);
    await sincronizacao.apagarTudo(ids);
    return ids;
  });
  return pc;
}

function criarMundo() {
  const google = criarFakeGoogle();
  const mundo = { tempo: INICIO, comRede: true, nuvem: criarNuvem(google, () => mundo.comRede) };
  mundo.naNuvem = () => textos(google.frasesDe(CONTA));
  mundo.computador = opcoes => criarComputador(mundo, opcoes);
  mundo.tudoDe = pc => ({ naTela: textos(pc.tela), nesteComputador: textos(pc.local.frases || []), naNuvem: mundo.naNuvem() });
  return mundo;
}

module.exports = { criarMundo, novaFrase, textos, INICIO, MINUTO, HORA };
