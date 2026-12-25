'use strict';

const vm = require('vm');
const { chromeDoServiceWorker } = require('./chrome-do-service-worker.js');
const { criarMundo, areaDo, buscarDo, roteiro, credenciaisDe } = require('./mundo_das_edicoes.js');

const CONHECIDAS = ['the', 'left', 'harbour'];

const ajustesDaPessoa = agora => ({
  pm_auto_miner_settings: { en: { enabled: true, dailyLimit: 20 } },
  ankiBridgePresets: { en: { nivel: 'avancado' } },
  pm_auto_keyword_vocab_en: {
    cacheVersion: 2, deckName: 'PerpetualMiner::Inglês', createdAt: agora, words: CONHECIDAS, terms: [], wordInfo: {}, termInfo: {},
  },
});

function abrirOServiceWorker(mundo, pc) {
  const processo = { vivo: true };
  const area = dados => areaDo(mundo, processo, { dados, aoGravar: mudou => pc.avisarOPainel(mudou) });
  processo.chrome = chromeDoServiceWorker({ storage: { local: area(pc.local), sync: area(pc.sync) } });
  const contexto = vm.createContext({
    console: { log() {}, warn() {}, error() {} },
    navigator: { locks: { request: (nome, fazer) => pc.trancas.pedir(processo, nome, fazer) } },
    fetch: buscarDo(mundo, processo),
    chrome: processo.chrome,
    URL,
    setTimeout: (fazer, prazo) => mundo.marcarPrazo(fazer, prazo),
    clearTimeout: prazo => mundo.prazos.delete(prazo),
  });
  contexto.Date = class extends Date {
    constructor(...args) { super(...(args.length ? args : [mundo.tempo])); }
    static now() { return mundo.tempo; }
  };
  contexto.importScripts = (...arquivos) => arquivos.forEach(arquivo => roteiro(arquivo).runInContext(contexto));
  roteiro('background.js').runInContext(contexto);
  contexto.PerpetualMiner.Sincronizacao.lerCredenciais = async () => (pc.conta ? credenciaisDe(pc.conta) : null);
  return contexto;
}

function ligarOVideo(mundo, pc) {
  Object.assign(pc.local, ajustesDaPessoa(mundo.tempo), { pm_user_info: { uid: pc.conta } });
  const sw = abrirOServiceWorker(mundo, pc);
  const mandar = pedido => new Promise(responder => sw.aoReceberMensagem(pedido, {}, responder));
  pc.ouvirAFala = texto => mandar({ type: 'MINERACAO_AUTOMATICA_CANDIDATE', texto, origem: 'prime', contexto: null, lang: 'en' });
  pc.minerarAMao = texto => mandar({ type: 'MINERAR', texto, origem: 'prime', contexto: null, idioma: 'Inglês' });
  return pc;
}

function criarMundoComVideo() {
  const mundo = criarMundo();
  mundo.prazos = new Set();
  mundo.marcarPrazo = (fazer, prazo) => {
    const marcado = { fazer, vence: mundo.tempo + prazo };
    mundo.prazos.add(marcado);
    return marcado;
  };
  mundo.vencerOsPrazos = async opcoes => {
    for (const marcado of [...mundo.prazos]) {
      mundo.prazos.delete(marcado);
      mundo.tempo = Math.max(mundo.tempo, marcado.vence);
      marcado.fazer();
    }
    await mundo.correr(opcoes);
  };
  return { mundo, computador: nome => ligarOVideo(mundo, mundo.computador(nome)) };
}

module.exports = { criarMundoComVideo };
