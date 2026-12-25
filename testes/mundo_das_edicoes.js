'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { criarFakeGoogle } = require('../e2e/fakes/google.js');
const { clone, areaEmMemoria } = require('./area_em_memoria_do_sync.js');
const { chromeDoServiceWorker } = require('./chrome-do-service-worker.js');

const RAIZ = path.join(__dirname, '..');
const respirar = () => new Promise(resolve => setImmediate(resolve));

const paginaDoPainel = fs.readFileSync(path.join(RAIZ, 'painel/painel.html'), 'utf8');
const daSincronizacao = [...paginaDoPainel.matchAll(/<script src="\/(lib\/[^"]+)"/g)].map(m => m[1]);
const MAIOR_ID = 'lib/maior-id.js';
const antesDoHistorico = fs.existsSync(path.join(RAIZ, MAIOR_ID)) ? [MAIOR_ID] : [];
const DO_PAINEL = ['lib/idioma.js', 'lib/contexto.js', 'lib/filtro-das-frases.js', 'lib/mineracao.js', ...antesDoHistorico,
  ...daSincronizacao.slice(daSincronizacao.indexOf('lib/historico.js'), daSincronizacao.indexOf('lib/sincronizacao.js') + 1),
  'painel/painel-frases-lista.js', 'painel/painel-frases-cartao.js', 'painel/painel-frases-nuvem.js', 'painel/painel-frases-acoes.js'];

const roteiros = new Map();
function roteiro(arquivo) {
  if (!roteiros.has(arquivo)) roteiros.set(arquivo, new vm.Script(fs.readFileSync(path.join(RAIZ, arquivo), 'utf8'), { filename: arquivo }));
  return roteiros.get(arquivo);
}

function criarMundo() {
  const google = criarFakeGoogle();
  const mundo = { tempo: Date.UTC(2026, 10, 18, 12), pendentes: [], google, falhaDaRede: () => null, recusaGuardar: () => false };

  mundo.pedir = (processo, nome, efeito) => new Promise((resolve, reject) => {
    if (processo.vivo) mundo.pendentes.push({ processo, nome, efeito, resolve, reject });
  });

  mundo.dar = async indice => {
    const [pedido] = mundo.pendentes.splice(indice, 1);
    mundo.tempo += 5;
    try { pedido.resolve(await pedido.efeito()); } catch (erro) { pedido.reject(erro); }
    await respirar();
  };

  mundo.correr = async ({ segurar = () => false } = {}) => {
    await respirar();
    for (let voltas = 0; voltas < 10000; voltas++) {
      const indice = mundo.pendentes.findIndex(p => !segurar(p));
      if (indice < 0) return;
      await mundo.dar(indice);
    }
    throw new Error('o mundo não parou');
  };

  mundo.computador = (nome, { desvio = 0 } = {}) => criarComputador(mundo, nome, desvio);
  return mundo;
}

async function perguntarAoGoogle(google, url, opcoes) {
  let resposta;
  await google.tratar({
    request: () => ({
      url: () => url, method: () => opcoes.method || 'GET', headers: () => ({}), postDataJSON: () => JSON.parse(opcoes.body),
    }),
    fulfill: async recebida => { resposta = recebida; },
  });
  return resposta;
}

const nomeDoPedido = (url, opcoes) => `${opcoes.method || 'GET'} ${new URL(url).pathname.replace(/^.*\/documents\/?/, '')}`;

function buscarDo(mundo, processo) {
  return async (url, opcoes = {}) => {
    const nome = nomeDoPedido(url, opcoes);
    const falha = mundo.falhaDaRede(nome);
    const resposta = await mundo.pedir(processo, `→ ${nome}`, () => (falha ? null : perguntarAoGoogle(mundo.google, url, opcoes)));
    await mundo.pedir(processo, `← ${nome}`, () => { if (falha) throw new TypeError('Failed to fetch'); });
    return { ok: resposta.status < 300, status: resposta.status, json: async () => JSON.parse(resposta.body) };
  };
}

function criarTrancas() {
  const filas = new Map();
  const servir = nome => {
    const [vez] = filas.get(nome);
    if (!vez || vez.andando) return;
    vez.andando = true;
    const soltar = () => { filas.set(nome, filas.get(nome).filter(p => p !== vez)); servir(nome); };
    Promise.resolve().then(vez.fazer).then(
      valor => { soltar(); vez.resolve(valor); }, erro => { soltar(); vez.reject(erro); });
  };
  return {
    pedir: (processo, nome, fazer) => new Promise((resolve, reject) => {
      if (!filas.has(nome)) filas.set(nome, []);
      filas.get(nome).push({ processo, fazer, resolve, reject });
      servir(nome);
    }),
    morreu: processo => {
      for (const nome of filas.keys()) {
        filas.set(nome, filas.get(nome).filter(p => p.processo !== processo));
        servir(nome);
      }
    },
  };
}

function areaDo(mundo, processo, { dados, aoGravar = () => {} }) {
  const area = areaEmMemoria(dados);
  const vez = (metodo, depois = () => {}) => (arg, pronto) => {
    const copia = clone(arg);
    const promessa = mundo.pedir(processo, `${metodo} ${Object.keys(copia || {})}`, async () => {
      if (metodo === 'set' && Object.keys(copia).some(chave => mundo.recusaGuardar(chave))) throw new Error('QUOTA_BYTES');
      const lido = await area[metodo](copia);
      depois(copia);
      return lido;
    });
    if (!pronto) return promessa;
    promessa.then(pronto, erro => {
      processo.chrome.runtime.lastError = erro;
      pronto();
      delete processo.chrome.runtime.lastError;
    });
    return undefined;
  };
  return { get: vez('get'), set: vez('set', aoGravar), remove: vez('remove') };
}

function elemento() {
  const ouvintes = {};
  return {
    value: '', textContent: '', append() {}, remove() {}, focus() {},
    addEventListener: (evento, ouvinte) => { ouvintes[evento] = ouvinte; },
    disparar: evento => ouvintes[evento]({ preventDefault() {} }),
  };
}

function documentoDeMentira() {
  const elementos = new Map();
  return {
    getElementById: id => elementos.get(id) || elementos.set(id, elemento()).get(id),
    querySelector: () => null, addEventListener() {}, visibilityState: 'visible',
  };
}

const pecasDaTela = () => ({
  textoDaVoz: id => id,
  Conta: { SITUACOES: new Proxy({}, { get: (_, nome) => String(nome) }), mostrarSincronizacao() {} },
  ChaveDaOpenAI: { aoMudar() {}, sincronizar: async () => {}, apagar: async () => {} },
  Envio: { apagarTudo() {} },
  Veio: { mostrarToastDeSucesso() {}, montarAviso: elemento },
});

function contextoDe(mundo, pc, { processo, documento, pecas = {} }) {
  processo.chrome = { runtime: {}, storage: {
    local: areaDo(mundo, processo, { dados: pc.local, aoGravar: pc.avisarOPainel }),
    sync: areaDo(mundo, processo, { dados: pc.sync }),
  } };
  const contexto = vm.createContext({
    console: { log() {}, warn() {}, error() {} },
    navigator: { locks: { request: (nome, fazer) => pc.trancas.pedir(processo, nome, fazer) } },
    fetch: buscarDo(mundo, processo),
    document: documento,
    chrome: processo.chrome,
    PerpetualMiner: pecas,
    URL,
    setTimeout,
  });
  contexto.Date = class extends Date { static now() { return mundo.tempo + pc.desvio; } };
  return contexto;
}

const credenciaisDe = uid => ({ uid, idToken: 'token', refreshToken: 'renova', expiresAt: Number.MAX_SAFE_INTEGER });

function ligarOServiceWorker(mundo, pc) {
  const processo = { vivo: true };
  const contexto = contextoDe(mundo, pc, { processo });
  contexto.chrome = chromeDoServiceWorker({ storage: processo.chrome.storage });
  contexto.importScripts = (...arquivos) => arquivos.forEach(arquivo => roteiro(arquivo).runInContext(contexto));
  contexto.importScripts('background.js');
  const { Sincronizacao } = contexto.PerpetualMiner;
  contexto.nuvemDaConta = async () => (pc.conta
    ? Sincronizacao.nuvemHttp({ sessao: Sincronizacao.criarSessao({ credenciais: credenciaisDe(pc.conta) }) })
    : null);
  pc.sw = { processo };
  pc.minerar = texto => contexto.minerar({ texto, origem: 'netflix', idioma: 'Inglês' });
}

function ligarOPainel(mundo, pc) {
  pc.avisarOPainel = ({ frases }) => {
    if (frases && pc.painel) pc.painel.lista.receberDoArmazenamento(clone(frases), { comConta: Boolean(pc.conta) });
  };

  pc.abrirOPainel = async () => {
    const processo = { vivo: true };
    const documento = documentoDeMentira();
    const contexto = contextoDe(mundo, pc, { processo, documento, pecas: pecasDaTela() });
    for (const arquivo of DO_PAINEL) roteiro(arquivo).runInContext(contexto);
    const pm = contexto.PerpetualMiner;
    const lista = pm.ListaDeFrases.criar({ historico: pm.Historico, filtrar: pm.FiltroDasFrases.filtrarFrases });
    pc.painel = { processo, pm, lista, documento };
    pm.FrasesNuvem.iniciar({ lista });
    pm.FrasesCartao.iniciar({ lista, salvarNaNuvem: pm.FrasesNuvem.salvarNaNuvem });
    pm.FrasesAcoes.iniciar({ lista, avisar() {}, tirarAviso() {}, abrirModal() {}, fecharModal() {}, usuarioLogado: () => pc.conta });
    return pc.entrar(pc.conta);
  };

  pc.fecharOPainel = () => {
    if (!pc.painel) return;
    const { processo } = pc.painel;
    processo.vivo = false;
    mundo.pendentes = mundo.pendentes.filter(p => p.processo !== processo);
    pc.trancas.morreu(processo);
    pc.painel = null;
  };

  pc.sair = () => {
    pc.conta = null;
    pc.painel.pm.FrasesNuvem.desconectar();
    pc.painel.pm.FrasesNuvem.carregarLocal();
  };

  pc.entrar = async uid => {
    const { FrasesNuvem } = pc.painel.pm;
    pc.conta = uid;
    FrasesNuvem.conectar(credenciaisDe(uid));
    if (pc.local.pm_migrated === uid) return FrasesNuvem.carregarDaNuvem();
    await FrasesNuvem.migrar();
    pc.local.pm_migrated = uid;
    return undefined;
  };
}

function ligarAsAcoes(mundo, pc) {
  const pecas = () => pc.painel.pm;
  pc.recarregar = () => pecas().FrasesNuvem.carregarDaNuvem();
  pc.naTela = () => clone(pc.painel.lista.frases());
  pc.comOTexto = texto => pc.naTela().find(f => f.texto === texto);
  pc.apagar = ids => pecas().FrasesAcoes.apagarFrases(ids);
  pc.apagarTudo = () => pecas().FrasesAcoes.apagarTudo({ ids: pc.naTela().map(f => f.id), em: mundo.tempo });
  pc.editarTexto = (id, texto) => {
    const { FrasesCartao } = pecas();
    FrasesCartao.editarTextoFrase(id);
    FrasesCartao.aoDigitarNaEdicao({ target: { matches: () => true, value: texto } });
    FrasesCartao.terminarEdicaoDeTexto(true);
  };
  pc.marcarPalavra = (id, word, idx) => pecas().FrasesCartao.escolherPalavra({ dataset: { id, idx, word } });
  pc.mudarContexto = (ids, { fonte = '', titulo = '', detalhe = '' }) => {
    pecas().FrasesAcoes.abrirEditarContexto(ids);
    const { documento } = pc.painel;
    for (const [campo, valor] of Object.entries({ fonte, titulo, detalhe })) documento.getElementById(`modal-${campo}`).value = valor;
    documento.getElementById('form-contexto').disparar('submit');
  };
  pc.marcarEnviadas = async ids => pecas().FrasesNuvem.nuvem().gravarFrases(await pc.painel.lista.marcarEnviadas(ids));
}

function criarComputador(mundo, nome, desvio) {
  const pc = { nome, desvio, conta: 'u1', local: { pm_migrated: 'u1' }, sync: {}, trancas: criarTrancas(), painel: null };
  for (const ligar of [ligarOPainel, ligarOServiceWorker, ligarAsAcoes]) ligar(mundo, pc);
  return pc;
}

module.exports = { criarMundo, clone };
