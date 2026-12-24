'use strict';

const assert = require('assert');
const fs = require('fs');
const test = require('node:test');
const vm = require('vm');
const { chromeDoServiceWorker } = require('./chrome-do-service-worker');

const EN = 'pm_auto_keyword_vocab_en';
const RU = 'pm_auto_keyword_vocab_ru';
const RESPONDE = async () => ({ status: 200, texto: JSON.stringify({ words: [], source: 'anki' }) });
const RECUSA = async () => ({ status: 503, texto: '{}' });

const ligados = (en, ru) => ({ en: { enabled: en, dailyLimit: 20 }, ru: { enabled: ru, dailyLimit: 20 } });

async function assentar() {
  for (let volta = 0; volta < 30; volta++) await new Promise(resolver => setImmediate(resolver));
}

function abrirOServiceWorker({ settings, aoAnki = {}, aoGravar = () => true }) {
  const armazenamento = { pm_auto_miner_settings: settings };
  const lidos = [];
  const ouvintesDoStorage = [];
  let aoReceber = null;
  const contexto = {
    console,
    navigator: globalThis.navigator,
    AbortSignal,
    setTimeout,
    clearTimeout,
    Date,
    importScripts: (...arquivos) => arquivos.forEach(arquivo => vm.runInContext(fs.readFileSync(arquivo, 'utf8'), contexto, { filename: arquivo })),
    fetch: async (_url, { body }) => {
      const { lang } = JSON.parse(body);
      lidos.push(lang);
      return (aoAnki[lang] || RESPONDE)();
    },
    chrome: chromeDoServiceWorker({
      runtime: { onMessage: { addListener: ouvinte => { aoReceber = ouvinte; } } },
      storage: {
        onChanged: { addListener: ouvinte => ouvintesDoStorage.push(ouvinte) },
        local: {
          get: (padroes, devolver) => devolver(Object.fromEntries(Object.entries(padroes || {}).map(([chave, padrao]) => [chave, armazenamento[chave] ?? padrao]))),
          set: (valores, pronto) => {
            const aceitos = Object.entries(valores).filter(([chave]) => aoGravar(chave));
            Object.assign(armazenamento, Object.fromEntries(aceitos));
            const mudancas = Object.fromEntries(aceitos.map(([chave, newValue]) => [chave, { newValue }]));
            if (aceitos.length) setImmediate(() => ouvintesDoStorage.forEach(ouvinte => ouvinte(mudancas, 'local')));
            pronto?.();
          },
        },
      },
    }),
  };
  vm.createContext(contexto);
  vm.runInContext(fs.readFileSync('background.js', 'utf8'), contexto, { filename: 'background.js' });
  contexto.PerpetualMiner.PareamentoComOAnki = {
    pedirAssinado: async (endereco, pedido, opcoes, enviar) => enviar(endereco, { ...pedido, corpoEmTexto: JSON.stringify(pedido.corpo) }, opcoes),
  };
  const mandar = async mensagem => {
    const respostas = [];
    aoReceber(mensagem, { id: 'pm' }, resposta => respostas.push(resposta.ok));
    await assentar();
    return respostas;
  };
  const ligarORusso = () => mandar({ type: 'MINERACAO_AUTOMATICA_SET_SETTINGS', settings: { ru: { enabled: true } } });
  const lerOInglesDaLegenda = async () => { await contexto.getAutoKeywordVocabulary('en'); await assentar(); };
  return { armazenamento, lidos, mandar, ligarORusso, lerOInglesDaLegenda };
}

test('ligar o idioma lê o Vocabulário dele, e a resposta não espera a leitura', async () => {
  const servico = abrirOServiceWorker({ settings: ligados(false, false), aoAnki: { ru: () => new Promise(() => {}) } });
  assert.deepStrictEqual(await servico.ligarORusso(), [true], 'a tela tem a resposta com a leitura ainda presa');
  assert.deepStrictEqual(servico.lidos, ['ru']);
});

test('ligar o russo com a leitura do inglês em curso lê o russo sem esperar e sem repetir o inglês', async () => {
  let soltarOIngles;
  const presa = new Promise(resolver => { soltarOIngles = resolver; });
  const servico = abrirOServiceWorker({ settings: ligados(true, false), aoAnki: { en: () => presa.then(RESPONDE) } });

  await servico.mandar({ type: 'VOCABULARIO_LER_O_QUE_FALTA' });
  await servico.ligarORusso();
  assert.deepStrictEqual(servico.lidos, ['en', 'ru']);
  assert.ok(servico.armazenamento[RU], 'o russo já está gravado');

  soltarOIngles();
  await assentar();
  assert.ok(servico.armazenamento[EN]);
  assert.deepStrictEqual(servico.lidos, ['en', 'ru'], 'e cada idioma foi lido uma vez');
});

test('a leitura do inglês por uma legenda faz a do russo ligado, uma vez de cada', async () => {
  const servico = abrirOServiceWorker({ settings: ligados(true, true) });
  await servico.lerOInglesDaLegenda();
  assert.deepStrictEqual(servico.lidos, ['en', 'ru']);
  assert.ok(servico.armazenamento[RU]);
});

test('a leitura do inglês não faz a do russo desligado', async () => {
  const servico = abrirOServiceWorker({ settings: ligados(true, false) });
  await servico.lerOInglesDaLegenda();
  assert.deepStrictEqual(servico.lidos, ['en']);
});

test('com o Anki recusando, a legenda não puxa a leitura do outro idioma', async () => {
  const servico = abrirOServiceWorker({ settings: ligados(true, true), aoAnki: { en: RECUSA, ru: RECUSA } });
  await servico.lerOInglesDaLegenda();
  assert.deepStrictEqual(servico.lidos, ['en']);
});

test('a leitura que não pôde ser gravada não vira uma repetição sem fim', async () => {
  const servico = abrirOServiceWorker({ settings: ligados(true, true), aoGravar: chave => chave !== RU });
  await servico.lerOInglesDaLegenda();
  assert.deepStrictEqual(servico.lidos, ['en', 'ru']);
});
