'use strict';

const assert = require('assert');
const { carregarCatalogo } = require('../scripts/voz-do-catalogo.js');
const { carregarORelato } = require('./apoio-do-relato');

const catalogo = carregarCatalogo();
const { RelatoAviso, RelatoEnvio, RelatoFila } = carregarORelato(['relato-envio', 'relato-fila', 'relato-guardado', 'relato-aviso']);
globalThis.PerpetualMiner.CATALOGO_DA_VOZ = catalogo;
delete globalThis.PerpetualMiner.textoDaVoz;
require('../lib/voz/texto.js');
const { textoDaVoz } = globalThis.PerpetualMiner;

const aviso = desfecho => RelatoAviso.doDesfecho(desfecho, textoDaVoz);
const ENVIADO = 'Relato enviado';
const NAO_DEU = 'Não deu para enviar agora';

assert.strictEqual(RelatoAviso.RESULTADO.ENVIADO, RelatoEnvio.RESULTADO.ENVIADO, 'o aviso usa a mesma palavra que o envio');
assert.strictEqual(RelatoAviso.RESULTADO.EM_REVISAO, RelatoEnvio.RESULTADO.EM_REVISAO);
assert.strictEqual(RelatoAviso.RESULTADO.GUARDADO, RelatoFila.GUARDADO);

assert.deepStrictEqual(aviso({ resultado: 'enviado', url: 'https://github.com/o/r/issues/7' }), { falhou: false, titulo: ENVIADO, ligacao: { rotulo: 'Ver', href: 'https://github.com/o/r/issues/7' } });
assert.deepStrictEqual(aviso({ resultado: 'enviado', url: null }), { falhou: false, titulo: ENVIADO, ligacao: null }, 'sem issue pública, sem Ver');
assert.deepStrictEqual(aviso({ resultado: 'emRevisao', url: 'https://github.com/o/r/issues/7' }), { falhou: false, titulo: ENVIADO, ligacao: null }, 'em revisão diz enviado e nunca leva a ligação');
assert.deepStrictEqual(aviso({ resultado: 'guardado' }), { falhou: false, titulo: 'Relato guardado. Sai sozinho quando a internet voltar.', ligacao: null });
assert.match(aviso({ resultado: 'guardado', esperarAte: Date.now() + 3_600_000 }).titulo, /^Limite de relatos atingido/, 'guardado com prazo diz o limite');
for (const resultado of ['recusado', 'limite', 'indisponivel', 'qualquer-outro', undefined]) {
  assert.deepStrictEqual(aviso({ resultado }), { falhou: true, titulo: NAO_DEU, ligacao: null }, `${resultado} é erro`);
}
assert.deepStrictEqual(aviso(null), { falhou: true, titulo: NAO_DEU, ligacao: null });

const daResposta = resposta => RelatoAviso.daResposta(resposta, textoDaVoz);
assert.strictEqual(daResposta({ ok: true, desfecho: { resultado: 'enviado' } }).falhou, false);
assert.strictEqual(daResposta({ ok: false, desfecho: { resultado: 'enviado' } }).falhou, true, 'resposta sem ok não vale, mesmo com desfecho');
assert.strictEqual(daResposta({ ok: true }).falhou, true, 'ok sem desfecho é erro');
assert.strictEqual(daResposta(null).falhou, true);
assert.strictEqual(daResposta(undefined).falhou, true);

console.log('ok: o aviso do relato sai de uma tabela só: enviado, em revisão, guardado, limite e erro');
