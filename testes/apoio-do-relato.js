'use strict';

const ARQUIVOS_DO_RELATO = ['idioma', 'relato-filtro', 'relato-do-log', 'mineracao-do-dia', 'ajustes-de-envio', 'atalhos', 'configuracao', 'relato-anexos', 'relato-montagem'];

function carregarORelato(extras = []) {
  globalThis.PerpetualMiner = {};
  globalThis.chrome = { storage: { local: { get() {}, set() {} }, onChanged: { addListener() {} } } };
  globalThis.PerpetualMiner.textoDaVoz = id => id;
  for (const arquivo of [...ARQUIVOS_DO_RELATO, ...extras]) require(`../lib/${arquivo}.js`);
  return globalThis.PerpetualMiner;
}

module.exports = { carregarORelato };
