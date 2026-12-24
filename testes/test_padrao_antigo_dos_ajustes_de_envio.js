'use strict';

const assert = require('assert');

let gravado;
globalThis.chrome = {
  runtime: {},
  storage: {
    local: {
      get: (padrao, retorno) => retorno({ ...padrao, ...(gravado !== undefined && { ankiBridgePresets: gravado }) }),
      set: (dados, retorno) => { gravado = dados.ankiBridgePresets; retorno(); },
    },
  },
};
globalThis.PerpetualMiner = {};
require('../lib/ajustes-de-envio.js');
const { AjustesDeEnvio } = globalThis.PerpetualMiner;
const { PADRAO } = AjustesDeEnvio;

const antigos = { en: { deckName: 'CIMV', nivel: 'avancado', versao: 3 }, ru: { deckName: 'RUSSIAN', versao: 1 } };

async function troca(guardado, baralhosDoAnki) {
  gravado = JSON.parse(JSON.stringify(guardado));
  const trocados = await AjustesDeEnvio.trocarOPadraoAntigo(baralhosDoAnki);
  return { trocados, nomes: { en: gravado.en?.deckName, ru: gravado.ru?.deckName }, gravado };
}

(async () => {
  let r = await troca(antigos, ['Default', 'PerpetualMiner::Inglês']);
  assert.deepStrictEqual(r.trocados, ['en', 'ru'], 'o padrão antigo que o Anki não tem é trocado nos dois Idiomas');
  assert.deepStrictEqual(r.nomes, { en: PADRAO.en.deckName, ru: PADRAO.ru.deckName }, 'e vira o Baralho que a Conexão cria');
  assert.strictEqual(r.gravado.en.nivel, 'avancado', 'o resto dos Ajustes do Idioma fica como estava');
  assert.strictEqual(r.gravado.en.versao, 4, 'a gravação sobe a versão, para outra aba aberta ver a mudança');

  r = await troca(antigos, ['Default', 'CIMV', 'RUSSIAN']);
  assert.deepStrictEqual([r.trocados, r.nomes], [[], { en: 'CIMV', ru: 'RUSSIAN' }], 'o dono, que tem o CIMV e o RUSSIAN no Anki, não muda');

  r = await troca(antigos, ['cimv', 'Default']);
  assert.deepStrictEqual([r.trocados, r.nomes.en, r.nomes.ru], [['ru'], 'CIMV', PADRAO.ru.deckName], 'o Anki não separa maiúsculas de minúsculas: cimv é o CIMV, e cada Idioma é visto sozinho');

  r = await troca({ en: { deckName: 'Inglês::Mineradas' }, ru: { deckName: 'Russo' } }, ['Default']);
  assert.deepStrictEqual([r.trocados, r.nomes], [[], { en: 'Inglês::Mineradas', ru: 'Russo' }], 'um Baralho que a pessoa escolheu não é tocado, exista ou não');

  r = await troca({ en: { deckName: 'RUSSIAN' }, ru: { deckName: 'CIMV' } }, ['Default']);
  assert.deepStrictEqual(r.trocados, [], 'o padrão antigo de um Idioma não vale no outro');

  gravado = undefined;
  assert.deepStrictEqual(await AjustesDeEnvio.trocarOPadraoAntigo(['Default']), [], 'sem nada gravado não há o que trocar, e nada é gravado');
  assert.strictEqual(gravado, undefined);

  gravado = JSON.parse(JSON.stringify(antigos));
  const ler = chrome.storage.local.get;
  let leituras = 0;
  chrome.storage.local.get = (padrao, retorno) => {
    if (++leituras === 2) gravado.en = { ...gravado.en, versao: 9 };
    ler(padrao, retorno);
  };
  const trocados = await AjustesDeEnvio.trocarOPadraoAntigo(['Default']);
  chrome.storage.local.get = ler;
  assert.deepStrictEqual([trocados, gravado.en.deckName, gravado.en.versao], [['ru'], 'CIMV', 9], 'se outra aba salvou no meio, a troca desiste e não pisa nela');
  console.log('ok: o padrão antigo gravado só é trocado quando o Anki respondeu e não tem esse Baralho');
})().catch(erro => { console.error(erro); process.exit(1); });
