'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const FONTES = ['historico.js', 'nuvem-do-firestore.js', 'sincronizacao.js']
  .map(arquivo => fs.readFileSync(path.join(__dirname, '..', 'lib', arquivo), 'utf8'));
const plano = valor => (valor === undefined ? undefined : JSON.parse(JSON.stringify(valor)));
const igual = (obtido, esperado, mensagem) => assert.deepStrictEqual(plano(obtido), esperado, mensagem);
const demora = (ms = 1) => new Promise(ok => setTimeout(ok, ms));

function bancoDeMentira(mundo) {
  const bancos = mundo.bancos = {};
  return {
    open(nome, versao) {
      const pedido = {};
      setTimeout(() => {
        if (mundo.naoAbre) {
          pedido.error = new Error('nao abre');
          pedido.onerror?.();
          return;
        }
        const banco = bancos[nome] ??= { versao: 0, lojas: {} };
        pedido.result = {
          createObjectStore: loja => { banco.lojas[loja] = {}; },
          transaction(loja, modo) {
            if (!['readonly', 'readwrite'].includes(modo)) throw new TypeError(`modo ${modo}`);
            const dados = banco.lojas[loja];
            if (!dados) throw new Error(`sem a loja ${loja}`);
            const tx = {};
            const fila = [];
            const pedir = (escreve, fazer) => {
              if (escreve && modo === 'readonly') throw new Error('so leitura');
              const req = {};
              fila.push(() => { req.result = fazer(); req.onsuccess?.(); });
              return req;
            };
            tx.objectStore = nomeDaLoja => {
              if (nomeDaLoja !== loja) throw new Error('fora da transacao');
              return {
                get: chave => pedir(false, () => dados[chave]),
                put: (valor, chave) => pedir(true, () => { dados[chave] = plano(valor); return chave; }),
                delete: chave => pedir(true, () => { delete dados[chave]; }),
              };
            };
            setTimeout(() => {
              if (mundo.aborta) {
                tx.error = new Error('abortou');
                tx.onabort?.();
                return;
              }
              while (fila.length) fila.shift()();
              tx.oncomplete?.();
            }, 1);
            return tx;
          },
          close: () => { mundo.fechados++; },
        };
        if (versao > banco.versao) {
          banco.versao = versao;
          pedido.onupgradeneeded?.();
        }
        pedido.onsuccess?.();
      }, 1);
      return pedido;
    },
  };
}

function carregarOCodigo() {
  const mundo = { fechados: 0, antiga: null, removidas: [], buscas: [], chrome: null };
  const trancas = {};
  const contexto = vm.createContext({
    setTimeout,
    navigator: {
      locks: {
        request(nome, fazer) {
          const vez = (trancas[nome] || Promise.resolve()).then(fazer);
          trancas[nome] = vez.catch(() => {});
          return vez;
        },
      },
    },
    chrome: {
      runtime: {},
      storage: {
        local: {
          async get() { await demora(); return { pm_firebase_auth: mundo.antiga }; },
          async remove(chave) { await demora(20); mundo.removidas.push(chave); mundo.antiga = null; },
        },
      },
    },
    fetch: async (...pedido) => { mundo.buscas.push(pedido); return { ok: true, json: async () => ({ id_token: 'do-fetch' }) }; },
    indexedDB: bancoDeMentira(mundo),
  });
  contexto.globalThis = contexto;
  for (const fonte of FONTES) vm.runInContext(fonte, contexto);
  mundo.chrome = contexto.chrome;
  mundo.S = contexto.PerpetualMiner.Sincronizacao;
  return mundo;
}

function montar({ local = {}, sync = {}, naNuvem = [], tombstones = [], agora = 1_000_000_000_000 } = {}) {
  const mundo = carregarOCodigo();
  const log = [];
  local.pm_listas_pendentes_uid ??= 'u1';
  const falhas = {};
  const demoras = {};
  const avisos = [];
  const operacao = async (nome, fazer) => {
    log.push(`> ${nome}`);
    await demora(demoras[nome] ?? 1);
    if (falhas[nome]) throw new Error(falhas[nome]);
    const valor = fazer?.();
    log.push(`< ${nome}`);
    return valor;
  };
  const area = (nomeDaArea, dados) => ({
    get(pedido) {
      return operacao(`${nomeDaArea}.get`, () => {
        if (pedido === null) return plano(dados);
        const padroes = typeof pedido === 'string' ? { [pedido]: undefined } : pedido;
        return plano(Object.fromEntries(Object.entries(padroes).map(([chave, padrao]) => [chave, chave in dados ? dados[chave] : padrao])));
      });
    },
    set: valores => operacao(`${nomeDaArea}.set ${Object.keys(valores)}`, () => Object.assign(dados, plano(valores))),
    remove: chaves => operacao(`${nomeDaArea}.remove ${chaves}`, () => { for (const chave of [].concat(chaves)) delete dados[chave]; }),
  });
  const nuvem = {
    uid: 'u1',
    listarFrases: () => operacao('nuvem.listarFrases', () => plano(naNuvem)),
    lerTombstones: () => operacao('nuvem.lerTombstones', () => new Map(tombstones)),
    gravarTombstones: ids => operacao(`nuvem.gravarTombstones ${[...ids]}`),
    apagarFrases: ids => operacao(`nuvem.apagarFrases ${[...ids]}`),
    gravarFrase: frase => operacao(`nuvem.gravarFrase ${frase.id}`, () => duranteASubida.forEach(fazer => fazer())),
    gravarFrases: frases => operacao(`nuvem.gravarFrases ${frases.map(f => f.id)}`),
  };
  const duranteASubida = [];
  const armazenamento = { local: area('local', local), sync: area('sync', sync) };
  const criar = (comNuvem = nuvem) => mundo.S.criarSincronizacao({
    nuvem: comNuvem, armazenamento, agora: () => agora, aviso: (m, e) => avisos.push([m, e.message]),
  });
  return { ...mundo, sinc: criar(), criar, nuvem, local, sync, log, falhas, demoras, avisos, agora, duranteASubida };
}

const feitas = log => log.filter(linha => linha.startsWith('< ')).map(linha => linha.slice(2));
const daNuvem = log => feitas(log).filter(linha => linha.startsWith('nuvem.') && !/listar|ler/.test(linha));
const escritas = log => feitas(log).filter(linha => !/\.get|listar|ler|sync\.remove/.test(linha));

function rodarCasos(nome, casos) {
  // Promessa que nunca resolve encerra o Node com código 0: sem isto o teste passaria calado.
  let terminou = false;
  process.on('exit', () => {
    if (terminou) return;
    console.error('o teste parou no meio: uma promessa nunca resolveu');
    process.exitCode = 1;
  });
  (async () => {
    for (const caso of casos) await caso();
    terminou = true;
    console.log(`${nome}: ok`);
  })().catch(falha => {
    console.error(falha);
    process.exit(1);
  });
}

module.exports = { demora, plano, igual, carregarOCodigo, montar, feitas, daNuvem, escritas, rodarCasos };
