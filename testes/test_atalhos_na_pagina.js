'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CODIGO = fs.readFileSync(path.join(__dirname, '..', 'lib', 'atalhos.js'), 'utf8');
const ALT_E = { type: 'keyboard', button: null, code: 'KeyE', altKey: true, ctrlKey: false, shiftKey: false, label: 'Alt+E' };

function carregarNaPagina() {
  const guardado = {};
  const doArmazenamento = [];
  const deMensagem = [];
  const daJanela = [];
  const contexto = vm.createContext({
    addEventListener: (tipo, ouvinte) => daJanela.push([tipo, ouvinte]),
    chrome: {
      storage: {
        local: { get: (padroes, responder) => responder({ ...padroes, ...guardado }) },
        onChanged: { addListener: ouvinte => doArmazenamento.push(ouvinte) },
      },
      runtime: { onMessage: { addListener: ouvinte => deMensagem.push(ouvinte) } },
    },
  });
  vm.runInContext(CODIGO, contexto);
  const lidos = [];
  contexto.PerpetualMiner.Atalhos.acompanharAtalhos(({ legenda }) => lidos.push(legenda.label));
  return {
    guardado, doArmazenamento, lidos,
    avisar: mensagem => deMensagem.forEach(ouvinte => ouvinte(mensagem)),
    mostrar: persisted => daJanela.filter(([tipo]) => tipo === 'pageshow').forEach(([, ouvinte]) => ouvinte({ persisted })),
  };
}

function aPaginaSegueOAvisoSemOuvirOArmazenamento() {
  const pagina = carregarNaPagina();
  assert.strictEqual(pagina.doArmazenamento.length, 0, 'a página não pode ouvir o armazenamento: cada Frase traria o Histórico inteiro');
  pagina.avisar({ type: 'OUTRA_MENSAGEM', atalhos: { legenda: ALT_E } });
  assert.deepStrictEqual(pagina.lidos, ['Alt+S']);
  pagina.avisar({ type: 'ATALHOS_MUDARAM', atalhos: { legenda: ALT_E } });
  assert.deepStrictEqual(pagina.lidos, ['Alt+S', 'Alt+E']);
}

function aPaginaRestauradaPeloVoltarReleOAtalho() {
  const pagina = carregarNaPagina();
  pagina.guardado.pm_atalho_legenda = ALT_E;
  pagina.mostrar(false);
  assert.deepStrictEqual(pagina.lidos, ['Alt+S'], 'na primeira carga o atalho já foi lido');
  pagina.mostrar(true);
  assert.deepStrictEqual(pagina.lidos, ['Alt+S', 'Alt+E']);
}

async function oServiceWorkerMandaOAtalhoNovoATodasAsAbas() {
  const enviados = [];
  const ouvintes = [];
  vm.runInContext(CODIGO, vm.createContext({
    importScripts: () => {},
    chrome: {
      storage: {
        local: { get: (padroes, responder) => responder({ ...padroes, pm_atalho_legenda: ALT_E }) },
        onChanged: { addListener: ouvinte => ouvintes.push(ouvinte) },
      },
      tabs: {
        query: async () => [{ id: 7 }, { id: 9 }],
        sendMessage: async (aba, { type, atalhos }) => { enviados.push([aba, type, atalhos.legenda.label]); },
      },
    },
  }));
  const mudar = async mudancas => {
    ouvintes.forEach(ouvinte => ouvinte(mudancas, 'local'));
    await new Promise(setImmediate);
  };
  await mudar({ frases: { newValue: [] } });
  assert.deepStrictEqual(enviados, [], 'uma Frase gravada não manda nada às abas');
  await mudar({ pm_atalho_legenda: { newValue: ALT_E } });
  assert.deepStrictEqual(enviados, [[7, 'ATALHOS_MUDARAM', 'Alt+E'], [9, 'ATALHOS_MUDARAM', 'Alt+E']]);
}

aPaginaSegueOAvisoSemOuvirOArmazenamento();
aPaginaRestauradaPeloVoltarReleOAtalho();
oServiceWorkerMandaOAtalhoNovoATodasAsAbas().then(() => {
  console.log('ok: a página segue o atalho pelo aviso e ao voltar, sem ouvir o armazenamento');
});
