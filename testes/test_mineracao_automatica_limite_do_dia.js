'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromeDoServiceWorker } = require('./chrome-do-service-worker');

process.chdir(path.join(__dirname, '..'));

const copia = valor => JSON.parse(JSON.stringify(valor));
const esperar = ms => new Promise(resolve => setTimeout(resolve, ms));

function armazenamentoLento(dados) {
  return {
    get: async pedido => {
      await esperar(2);
      return Object.fromEntries(Object.entries(pedido).map(([chave, padrao]) => [chave, copia(chave in dados ? dados[chave] : padrao)]));
    },
    set: async valores => {
      await esperar(2);
      for (const [chave, valor] of Object.entries(valores)) dados[chave] = copia(valor);
    },
  };
}

function serviceWorker(dados) {
  const area = armazenamentoLento(dados);
  const ouvintes = [];
  const contexto = {
    console,
    navigator: globalThis.navigator,
    fetch: async () => ({ ok: false }),
    setTimeout,
    clearTimeout,
    Date,
    chrome: chromeDoServiceWorker({
      runtime: { onMessage: { addListener: ouvinte => ouvintes.push(ouvinte) } },
      storage: { local: {
        get: (pedido, devolver) => { area.get(pedido).then(devolver); },
        set: (valores, pronto) => { area.set(valores).then(() => pronto?.()); },
      } },
    }),
  };
  contexto.importScripts = (...arquivos) => arquivos.forEach(arquivo =>
    vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto, { filename: arquivo }));
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync('background.js', 'utf8'), contexto, { filename: 'background.js' });
  const mandar = mensagem => new Promise(resolve => { ouvintes.forEach(ouvinte => ouvinte(mensagem, {}, resolve)); });
  return { mandar };
}

function dadosDoDia({ limite }) {
  return {
    pm_auto_miner_settings: { en: { enabled: false, dailyLimit: 20 }, ru: { enabled: true, dailyLimit: limite } },
    pm_auto_keyword_vocab_ru: { cacheVersion: 2, deckName: 'PerpetualMiner::Russo', createdAt: Date.now(), words: [], terms: [], wordInfo: {}, termInfo: {} },
    ankiBridgePresets: { ru: { nivel: 'avancado' } },
    frases: [],
  };
}

const LINHAS_EM_RUSSO = ['Я улыбаюсь', 'Я смеюсь', 'Я плачу', 'Я читаю', 'Я пишу'];
const candidata = texto => ({ type: 'MINERACAO_AUTOMATICA_CANDIDATE', texto, lang: 'ru', origem: 'prime', contexto: null });

async function cincoLinhasDeUmaVezComLimiteDoisGravamDuasFrases() {
  const dados = dadosDoDia({ limite: 2 });
  const { mandar } = serviceWorker(dados);

  const respostas = await Promise.all(LINHAS_EM_RUSSO.map(texto => mandar(candidata(texto))));

  assert.strictEqual(dados.frases.length, 2, 'só duas Frases entram no Histórico');
  assert.deepStrictEqual(respostas.map(r => r.action).sort(), ['saved', 'saved', 'skip', 'skip', 'skip']);
  assert.deepStrictEqual(respostas.filter(r => r.action === 'skip').map(r => r.reason), ['daily_limit', 'daily_limit', 'daily_limit']);
  assert.strictEqual(dados.pm_auto_miner_daily.ru.count, 2, 'o contador do dia fica em 2');
}

async function mudarOLimiteEnquantoAsLinhasSaoSomadasNaoPerdeSoma() {
  const dados = dadosDoDia({ limite: 10 });
  const { mandar } = serviceWorker(dados);

  const linhas = LINHAS_EM_RUSSO.slice(0, 3).map(texto => mandar(candidata(texto)));
  const ajuste = esperar(25).then(() => mandar({ type: 'MINERACAO_AUTOMATICA_SET_SETTINGS', settings: { ru: { dailyLimit: 8 } } }));
  const respostas = await Promise.all([...linhas, ajuste]);

  const gravadas = respostas.slice(0, 3).filter(r => r.action === 'saved').length;
  assert.strictEqual(dados.frases.length, gravadas);
  assert.strictEqual(dados.pm_auto_miner_daily.ru.count, gravadas, 'nenhuma soma se perdeu');
  assert.strictEqual(dados.pm_auto_miner_settings.ru.dailyLimit, 8, 'o novo limite ficou');
}

(async () => {
  const casos = [cincoLinhasDeUmaVezComLimiteDoisGravamDuasFrases, mudarOLimiteEnquantoAsLinhasSaoSomadasNaoPerdeSoma];
  let falhas = 0;
  for (const caso of casos) {
    try {
      await caso();
      console.log(`ok  ${caso.name}`);
    } catch (erro) {
      falhas++;
      console.log(`FALHOU  ${caso.name}\n${erro.message}`);
    }
  }
  if (falhas) process.exit(1);
  console.log('test_mineracao_automatica_limite_do_dia.js: tudo certo');
})();
