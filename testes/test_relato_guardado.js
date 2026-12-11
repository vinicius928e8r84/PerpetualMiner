'use strict';

const assert = require('assert');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');

globalThis.PerpetualMiner = { CATALOGO_DA_VOZ: carregarCatalogo() };
require('../lib/voz/texto.js');
require('../lib/relato-guardado.js');
const { textoDaVoz, RelatoGuardado } = globalThis.PerpetualMiner;

const aviso = (desfecho, agora) => RelatoGuardado.textoDoGuardado(desfecho, textoDaVoz, agora);
const hora = (h, min) => new Date(2026, 11, 11, h, min).getTime();
const AGORA = hora(3, 0);

assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: null }), 'Relato guardado. Sai sozinho quando a internet voltar.', 'sem prazo é internet');
assert.strictEqual(aviso({ resultado: 'guardado' }), 'Relato guardado. Sai sozinho quando a internet voltar.');
assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: hora(4, 0) }, AGORA), 'Limite de relatos atingido. Este sai sozinho a partir das 04:00.', 'com prazo é o limite, na hora local');
assert.strictEqual(aviso({ resultado: 'guardado', esperarAte: hora(15, 7) }, AGORA), 'Limite de relatos atingido. Este sai sozinho a partir das 15:07.');
assert.doesNotMatch(aviso({ resultado: 'guardado', esperarAte: hora(4, 0) }, AGORA), /internet/, 'o aviso do limite não culpa a internet');

const HORA = 3_600_000;
const instante = (ano, mes, dia, h, min) => Date.UTC(ano, mes - 1, dia, h, min);
const casos = [
  // [fuso, agora (UTC), espera, o que o aviso diz]
  ['America/Rio_Branco', instante(2026, 12, 12, 3, 8), 21 * HORA, 'amanhã a partir das 19:08'],
  ['America/New_York', instante(2026, 12, 12, 3, 8), 21 * HORA, 'amanhã a partir das 19:08'],
  ['Europe/Berlin', instante(2026, 12, 12, 3, 8), 21 * HORA, 'amanhã a partir das 01:08'],
  ['Asia/Kolkata', instante(2026, 12, 12, 3, 8), 21 * HORA, 'amanhã a partir das 05:38'],
  ['America/Rio_Branco', instante(2026, 12, 12, 3, 8), 40 * 60_000, 'a partir das 22:48'],
  ['America/New_York', instante(2026, 12, 12, 3, 8), 40 * 60_000, 'a partir das 22:48'],
  ['Europe/Berlin', instante(2026, 12, 12, 3, 8), 40 * 60_000, 'a partir das 04:48'],
  ['Asia/Kolkata', instante(2026, 12, 12, 3, 8), 40 * 60_000, 'a partir das 09:18'],
  ['Europe/Berlin', instante(2026, 12, 12, 22, 40), 80 * 60_000, 'amanhã a partir das 00:00'],
  ['Asia/Kolkata', instante(2026, 12, 12, 17, 50), 20 * 60_000, 'amanhã a partir das 00:00'],
  ['America/New_York', instante(2027, 3, 14, 4, 30), 24 * HORA, 'a partir de 15 de março, às 00:30'],
  ['Europe/Berlin', instante(2027, 3, 27, 22, 30), 24 * HORA, 'a partir de 29 de março, às 00:30'],
];
for (const [fuso, agora, espera, esperado] of casos) {
  process.env.TZ = fuso;
  const texto = aviso({ resultado: 'guardado', esperarAte: agora + espera }, agora);
  assert.strictEqual(texto, `Limite de relatos atingido. Este sai sozinho ${esperado}.`, `${fuso}: o aviso diz o dia quando a hora de volta não é de hoje`);
}

console.log('ok: o aviso do relato guardado');
