'use strict';

const assert = require('assert');

const { carregarORelato } = require('./apoio-do-relato');

const { RelatoMontagem } = carregarORelato();

const AGORA = Date.UTC(2026, 11, 2, 14, 5, 42, 123);
const montar = (extra = {}) => RelatoMontagem.montar({ instalacao: 'i', descricao: '', origem: {}, agora: AGORA, ...extra });
const publico = extra => montar(extra).publico;
const privado = extra => montar(extra).privado;

for (const secao of ['conta', 'atalhos', 'ia', 'chave', 'anki', 'aparencia', 'perigo']) {
  const tela = `painel/configuracoes/${secao}`;
  assert.strictEqual(publico({ origem: { tela } }).tela, tela);
}
assert.strictEqual(publico({ origem: { tela: 'boas-vindas/passo-3' } }).tela, 'boas-vindas/passo-3');
assert.strictEqual(publico({ origem: { tela: 'x/boas-vindas/passo-3' } }).tela, 'outra');

assert.deepStrictEqual([...RelatoMontagem.CHAVES_DO_ARMAZENAMENTO].sort(), [
  'ankiBridgePresets', 'geminiApiKey', 'pm_anki_ja_conectou', 'pm_atalho', 'pm_atalho_legenda', 'pm_atalho_reportar',
  'pm_auto_miner_daily', 'pm_auto_miner_last_event', 'pm_auto_miner_settings', 'pm_boas_vindas', 'pm_chave_openai', 'pm_envio', 'pm_user_info',
], 'tudo o que o relato lê precisa ser pedido ao armazenamento');

const versao = valor => publico({ ambiente: { versao: valor } }).versao;
assert.strictEqual(versao('1.2.3'), '1.2.3');
assert.strictEqual(versao('v1.2'), null);
assert.strictEqual(versao('1.2 build de ana'), null);

const codigoDaOrigem = codigo => publico({ origem: { codigo } }).codigo;
assert.strictEqual(codigoDaOrigem('ABC-12'), 'ABC-12');
assert.strictEqual(codigoDaOrigem('xABC-12'), undefined);
assert.strictEqual(codigoDaOrigem('ABC-12 ana'), undefined);

const etapa = valor => publico({ fontes: { envio: { etapa: valor } } }).envio.etapa;
assert.strictEqual(etapa('wait_anki'), 'wait_anki');
assert.strictEqual(etapa('wait_anki ana@x'), null);

const codigosDoEnvio = codigos => publico({ fontes: { envio: { codigos } } }).envio.codigos;
assert.deepStrictEqual(codigosDoEnvio(['a', 'b', 'c', 'd', 'e', 'f']), ['a', 'b', 'c', 'd', 'e']);
assert.deepStrictEqual(codigosDoEnvio('anki_write_failed'), []);

assert.strictEqual(publico({ fontes: { boasVindas: { passo: 'pronto' } } }).boasVindas.passo, 'pronto');

const atalho = gravado => publico({ fontes: { armazenamento: { pm_atalho: gravado } } }).atalhos.selecao;
assert.strictEqual(atalho({ label: 'Botão 4' }), 'Botão 4');

const forma = tag => privado({ video: { publico: {}, privado: { legenda: { texto: 'oi', forma: [{ tag, classes: 'nao-e-lista', atributos: ['id', ''] }] } } } }).legenda.forma;
assert.deepStrictEqual(forma('ytd-player'), [{ tag: 'ytd-player', classes: [], atributos: ['id'] }]);
assert.deepStrictEqual(forma('<div'), []);
assert.deepStrictEqual(forma('div onclick=ana'), []);

const frase = extra => privado({ frase: { publico: {}, privado: { texto: 'uma frase', ...extra } } }).frase;
assert.deepStrictEqual(frase({ palavras: ['uma', '', 7] }), { texto: 'uma frase', palavras: ['uma'], contexto: {} });
assert.deepStrictEqual(frase({ contexto: { fonte: ['ana'], titulo: 'T' } }).contexto, { titulo: 'T' }, 'só texto é cortado e enviado');

assert.strictEqual(publico({ fotos: 'uma' }).fotos.quantas, 0);

const doVideo = dados => privado({ video: { publico: {}, privado: dados } });
assert.ok(!('tempoDoVideo' in doVideo({ tempoDoVideo: { atual: 'x' } })), 'sem tempo medido, o campo não sai');
assert.deepStrictEqual(doVideo({ tempoDoVideo: { atual: 12.34 } }).tempoDoVideo, { atual: 12.3 });

const DOIS_MIB = 2 * 1024 * 1024;
const jpeg = bytes => {
  const base64 = Buffer.alloc(bytes, 7).toString('base64');
  return `data:image/jpeg;base64,${base64}`;
};
assert.strictEqual(privado({ captura: jpeg(DOIS_MIB - 2) }).captura, jpeg(DOIS_MIB - 2));
assert.strictEqual(privado({ captura: jpeg(DOIS_MIB + 1) }).captura, undefined);
// `bytesDoBase64` conta o enchimento, então o limite é o do texto em base64, não o dos bytes.
const noLimite = letras => `data:image/jpeg;base64,${'A'.repeat(letras)}`;
const LETRAS_NO_LIMITE = Math.floor((DOIS_MIB * 4 + 3) / 3);
assert.ok(privado({ captura: noLimite(LETRAS_NO_LIMITE) }).captura, 'o maior texto aceito');
assert.ok(!privado({ captura: noLimite(LETRAS_NO_LIMITE + 1) }).captura, 'uma letra a mais não vai');

const longo = 'a'.repeat(1001);
const cortado = doVideo({ tempoDoVideo: { duracao: 1e9 }, ultimaTentativaDeMinerar: longo });
assert.strictEqual(cortado.tempoDoVideo.duracao, 864000);
assert.strictEqual(cortado.ultimaTentativaDeMinerar.length, 500);
const forma1 = Array.from({ length: 5 }, () => ({ tag: 'div', classes: Array.from({ length: 11 }, () => longo), atributos: Array.from({ length: 21 }, () => longo) }));
const { forma: elementos } = doVideo({ legenda: { texto: longo, forma: forma1 } }).legenda;
assert.deepStrictEqual([elementos.length, elementos[0].classes.length, elementos[0].classes[0].length, elementos[0].atributos.length, elementos[0].atributos[0].length], [4, 10, 80, 20, 60]);
const inteira = frase({ texto: longo, palavras: Array.from({ length: 21 }, () => longo), contexto: { fonte: longo } });
assert.deepStrictEqual([inteira.texto.length, inteira.palavras.length, inteira.palavras[0].length, inteira.contexto.fonte.length], [1000, 20, 100, 100]);

assert.strictEqual(privado({ captura: `x${jpeg(3)}` }).captura, undefined, 'só a data URL inteira');

const navegador = agente => publico({ ambiente: { agente } }).navegador;
assert.deepStrictEqual(navegador(undefined), { chrome: null, sistema: 'outro' });

const ultimoEvento = evento => publico({ fontes: { armazenamento: { pm_auto_miner_last_event: evento } } }).mineracaoAutomatica.ultimoEvento;
assert.strictEqual(ultimoEvento('texto solto'), null);
assert.strictEqual(ultimoEvento({ action: 'saved' }).quando, null, 'sem hora, sem data inventada');

const foto = dados => publico({ fotos: [dados] }).fotos.itens[0];
assert.strictEqual(foto({ estado: 'lida', codigo: 'ABC-1' }).codigo, null);
assert.strictEqual(foto({ estado: 'lida', tamanho: 'ana' }).tamanho, null);

console.log('test_relato_montagem_formas_e_bordas: ok');
