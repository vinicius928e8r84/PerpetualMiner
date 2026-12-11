'use strict';

const assert = require('assert');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');

globalThis.PerpetualMiner = { CATALOGO_DA_VOZ: carregarCatalogo() };
require('../lib/voz/texto.js');
require('../lib/relato-guardado.js');
const { textoDaVoz, RelatoGuardado } = globalThis.PerpetualMiner;

const aviso = desfecho => RelatoGuardado.textoDoGuardado(desfecho, textoDaVoz);
const hora = (h, min) => new Date(2026, 11, 11, h, min).getTime();

assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: null }), 'Relato guardado. Sai sozinho quando a internet voltar.', 'sem prazo é internet');
assert.strictEqual(aviso({ resultado: 'guardado' }), 'Relato guardado. Sai sozinho quando a internet voltar.');
assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: hora(4, 0) }), 'Limite de relatos atingido. Este sai sozinho a partir das 04:00.', 'com prazo é o limite, na hora local');
assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: hora(15, 7) }), 'Limite de relatos atingido. Este sai sozinho a partir das 15:07.');
assert.doesNotMatch(aviso({ resultado: 'guardado', esperarAte: hora(4, 0) }), /internet/, 'o aviso do limite não culpa a internet');

console.log('ok: o aviso do relato guardado');
