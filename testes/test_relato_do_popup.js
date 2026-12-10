'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem } = carregarORelato();

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42);
const AMBIENTE = { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 340, altura: 600 }, agente: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131.0.0.0 Safari/537.36' };
const ORIGEM = { tela: 'popup', por: 'lugar-fixo' };
const montar = popup => RelatoMontagem.montar({ instalacao: '11111111-2222-4333-8444-555555555555', descricao: '', origem: ORIGEM, ambiente: AMBIENTE, agora: AGORA, popup });

assert(RelatoMontagem.AREAS.includes('popup'), 'o popup é uma tela conhecida');
assert.strictEqual(montar(null).publico.tela, 'popup');
assert.strictEqual('popup' in montar(null).publico, false, 'sem o estado do popup, o relato não leva o campo');

const doPopup = montar({ quadrosDaMineracao: { en: 'no_limite', ru: 'esperando_o_anki' }, aviso: 'POP-17' }).publico.popup;
assert.deepStrictEqual(doPopup, { quadrosDaMineracao: { en: 'no_limite', ru: 'esperando_o_anki' }, aviso: 'POP-17' });

for (const estado of RelatoMontagem.ESTADOS_DOS_QUADROS) {
  assert.strictEqual(montar({ quadrosDaMineracao: { en: estado, ru: estado } }).publico.popup.quadrosDaMineracao.en, estado);
}
assert.deepStrictEqual(montar({ quadrosDaMineracao: { en: 'ligada' } }).publico.popup, { quadrosDaMineracao: { en: 'ligada', ru: null }, aviso: null }, 'sem aviso de linha, o aviso vai vazio');

const forasDaLista = montar({ quadrosDaMineracao: { en: 'ana@example.com', ru: 'Ligada' }, aviso: 'Recarregue o popup', extra: 'x' }).publico.popup;
assert.deepStrictEqual(forasDaLista, { quadrosDaMineracao: { en: null, ru: null }, aviso: null }, 'só os estados e os avisos da lista fechada saem');
assert.strictEqual(montar({ aviso: 'MIN-03' }).publico.popup.aviso, null, 'o aviso é só um dos avisos de linha do popup');
assert.strictEqual(montar({ aviso: 'POP-16' }).publico.popup.aviso, 'POP-16');

(async () => {
  const { validar } = await import('../relato/worker/src/validar.mjs');
  const { ESQUEMA_DO_RELATO } = await import('../relato/worker/src/esquema.mjs');
  const corpo = JSON.parse(JSON.stringify(montar({ quadrosDaMineracao: { en: 'ligada', ru: 'carregando' }, aviso: 'POP-16' })));
  const aceito = validar(corpo, ESQUEMA_DO_RELATO);
  assert.deepStrictEqual([aceito.publico.tela, aceito.publico.popup], ['popup', corpo.publico.popup], 'o Worker aceita a tela e o estado do popup sem descartar nada');
  for (const estado of RelatoMontagem.ESTADOS_DOS_QUADROS) validar({ ...corpo, publico: { ...corpo.publico, popup: { quadrosDaMineracao: { en: estado, ru: estado } } } }, ESQUEMA_DO_RELATO);
  console.log('ok: o relato do popup leva a tela e o estado dos quadros, da lista fechada');
})().catch(falha => { console.error(falha); process.exit(1); });
