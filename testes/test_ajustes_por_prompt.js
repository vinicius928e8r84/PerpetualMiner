'use strict';

const assert = require('assert');

const gravado = {};
let gravacoes = 0;
globalThis.chrome = {
  runtime: {},
  storage: {
    local: {
      get(padroes, devolver) { devolver(Object.fromEntries(Object.entries(padroes).map(([chave, padrao]) => [chave, chave in gravado ? gravado[chave] : padrao]))); },
      set(valores, pronto) { gravacoes++; Object.assign(gravado, JSON.parse(JSON.stringify(valores))); pronto(); },
    },
    onChanged: { addListener() {} },
  },
};

globalThis.PerpetualMiner = {};
require('../lib/voz/catalogo.js');
require('../lib/voz/catalogo-configuracoes.js');
require('../lib/voz/catalogo-anki.js');
require('../lib/voz/catalogo-boas-vindas.js');
require('../lib/voz/catalogo-envio.js');
require('../lib/voz/catalogo-nivel.js');
require('../lib/voz/catalogo-relato.js');
require('../lib/voz/texto.js');
require('../lib/ajustes-de-envio.js');
require('../lib/ajustes-por-prompt.js');
const { AjustesDeEnvio, AjustesPorPrompt } = globalThis.PerpetualMiner;
const { conferir, aplicar, textoDoPrompt } = AjustesPorPrompt;

const PADRAO = AjustesDeEnvio.normalizar(null);
const emBloco = objeto => `Pronto! Aqui está:\n\n\`\`\`json\n${JSON.stringify(objeto, null, 2)}\n\`\`\`\n\nBons estudos.`;
const soAsMudancas = conferido => conferido.mudancas.map(({ lang, campo, de, para }) => [lang, campo, de, para]);

function testeDoPrompt() {
  const texto = textoDoPrompt();
  for (const chave of ['"en"', '"ru"', '"baralho"', '"nivel"', '"imagens"', '"sotaque_da_palavra"', '"sotaque_da_frase"']) {
    assert(texto.includes(chave), `o prompt explica a chave ${chave}`);
  }
  for (const valor of ['iniciante', 'intermediario', 'avancado', 'foto_real', 'gerada_por_ia', 'co.uk (Reino Unido)', 'ru (Rússia)']) {
    assert(texto.includes(valor), `o prompt lista a opção ${valor}`);
  }
  assert(!/frente|tipoProprio|ttsReserva/.test(texto), 'o prompt não oferece o que esta tela não aplica');
}

function testeDaRespostaLida() {
  const conferido = conferir(emBloco({
    en: { baralho: '  Inglês::Netflix ', nivel: 'intermediario', imagens: 'gerada_por_ia', sotaque_da_palavra: 'co.uk', sotaque_da_frase: 'com.au' },
    ru: { nivel: 'avancado' },
  }), PADRAO);
  assert.strictEqual(conferido.ok, true);
  assert.deepStrictEqual(soAsMudancas(conferido), [
    ['en', 'deckName', 'PerpetualMiner::Inglês', 'Inglês::Netflix'],
    ['en', 'nivel', 'iniciante', 'intermediario'],
    ['en', 'imageSource', '1', '2'],
    ['en', 'ttsWordTld', 'com', 'co.uk'],
    ['en', 'ttsPhraseTld', 'co.uk', 'com.au'],
    ['ru', 'nivel', 'iniciante', 'avancado'],
  ], 'cada ajuste pedido vira uma mudança, com o valor de antes e o de depois');
  assert.strictEqual(conferido.deFora, 0);
  assert.deepStrictEqual(conferido.versoes, { en: 0, ru: 0 });
}

function testeDaRespostaSemBloco() {
  const conferido = conferir('Claro: {"en": {"nivel": "avancado"}} e é isso.', PADRAO);
  assert.deepStrictEqual(soAsMudancas(conferido), [['en', 'nivel', 'iniciante', 'avancado']], 'sem cercas, vale o trecho entre a primeira e a última chave');
}

function testeDoQueFicaDeFora() {
  const conferido = conferir(emBloco({
    en: { nivel: 'expert', imagens: 'foto', sotaque_da_palavra: 'ru', baralho: 'Inglês::', frente: 'lacuna', deckName: 'X' },
    ru: 'avancado',
    fr: { nivel: 'iniciante' },
    perpetualminer: 1,
  }), PADRAO);
  assert.strictEqual(conferido.ok, false);
  assert.strictEqual(conferido.motivo, 'nada_muda');
  assert.strictEqual(conferido.deFora, 9, 'valor fora das opções, chave desconhecida, Idioma que não existe e Idioma que não é objeto ficam de fora, e cada um conta');

  const comProto = conferir('{"__proto__": {"nivel": "avancado"}, "en": {"__proto__": {"nivel": "avancado"}, "constructor": 1}}', PADRAO);
  assert.deepStrictEqual(comProto, { ok: false, motivo: 'nada_muda', deFora: 3 });
  assert.strictEqual({}.nivel, undefined, 'a resposta não mexe no protótipo');
}

function testeDoBaralhoRecusado() {
  for (const baralho of ['', '   ', 'a::', '::b', 'a::::b', 'linha\nquebrada', 'x'.repeat(201), 5, null, ['a']]) {
    const conferido = conferir(emBloco({ en: { baralho } }), PADRAO);
    assert.strictEqual(conferido.ok, false, `baralho ${JSON.stringify(baralho)} é recusado`);
    assert.strictEqual(conferido.deFora, 1);
  }
}

function testeDoNivelQueAFrenteNaoAceita() {
  const comProducao = AjustesDeEnvio.normalizar({ en: { frente: 'producao' } });
  const conferido = conferir(emBloco({ en: { nivel: 'avancado', imagens: 'gerada_por_ia' } }), comProducao);
  assert.deepStrictEqual(soAsMudancas(conferido), [['en', 'imageSource', '1', '2']], 'o Nível que tiraria a Frente Produção fica de fora: trocar a Frente mexe no Anki');
  assert.strictEqual(conferido.deFora, 1);
}

function testeDoQueNaoEConfiguracao() {
  for (const texto of ['', 'Não entendi a pergunta.', '{ isto não é JSON }', '```json\n[1, 2]\n```', '"en"', 42, null, `{"en": {"nivel": "avancado"}}${' '.repeat(20001)}`]) {
    const conferido = conferir(texto, PADRAO);
    assert.deepStrictEqual(conferido, { ok: false, motivo: 'sem_configuracao', deFora: 0 }, `sem configuração: ${String(texto).slice(0, 30)}`);
  }
}

function testeDoQueJaEstaGravado() {
  const conferido = conferir(emBloco({ en: { nivel: 'iniciante', baralho: 'PerpetualMiner::Inglês' } }), PADRAO);
  assert.deepStrictEqual(conferido, { ok: false, motivo: 'nada_muda', deFora: 0 });
}

function testeDoBlocoQueNaoEOPrimeiro() {
  const texto = 'Exemplo:\n```\nnpm install\n```\nAgora sim:\n```json\n{"ru": {"imagens": "gerada_por_ia"}}\n```';
  assert.deepStrictEqual(soAsMudancas(conferir(texto, PADRAO)), [['ru', 'imageSource', '1', '2']], 'vale o primeiro bloco que é uma configuração');
}

async function testeDeAplicarEDesfazer() {
  await AjustesDeEnvio.salvar('en', { ...PADRAO.en, frente: 'lacuna', ttsReserva: 'nenhuma' }, 0);
  const antes = await AjustesDeEnvio.ler();
  const conferido = conferir(emBloco({ en: { nivel: 'avancado', baralho: 'Inglês' }, ru: { sotaque_da_frase: 'ru', imagens: 'gerada_por_ia' } }), antes);

  const aplicado = await aplicar(conferido);
  assert.strictEqual(aplicado.ok, true);
  let agora = await AjustesDeEnvio.ler();
  assert.strictEqual(agora.en.nivel, 'avancado');
  assert.strictEqual(agora.en.deckName, 'Inglês');
  assert.strictEqual(agora.en.frente, 'lacuna', 'o que a resposta não pede continua como estava');
  assert.strictEqual(agora.en.ttsReserva, 'nenhuma');
  assert.strictEqual(agora.ru.imageSource, '2');
  assert.deepStrictEqual([agora.en.versao, agora.ru.versao], [2, 1]);

  const desfeito = await aplicar(aplicado.desfazer);
  assert.strictEqual(desfeito.ok, true);
  agora = await AjustesDeEnvio.ler();
  const semVersao = ajustes => Object.fromEntries(Object.entries(ajustes).map(([lang, { versao, ...resto }]) => [lang, resto]));
  assert.deepStrictEqual(semVersao(agora), semVersao(antes), 'Desfazer volta cada ajuste ao que era antes');
}

async function testeDoQueMudouDepois() {
  const lidos = await AjustesDeEnvio.ler();
  const conferido = conferir(emBloco({ en: { nivel: 'intermediario' }, ru: { nivel: 'intermediario' } }), lidos);
  await AjustesDeEnvio.salvar('ru', { ...lidos.ru, deckName: 'Outro' }, lidos.ru.versao);
  const antesDeAplicar = gravacoes;

  const aplicado = await aplicar(conferido);
  assert.deepStrictEqual(aplicado, { ok: false, motivo: 'desatualizada', lang: 'ru', desfazer: null });
  assert.strictEqual(gravacoes, antesDeAplicar, 'com um Idioma mudado depois da conferência, nada é gravado');
  assert.strictEqual((await AjustesDeEnvio.ler()).en.nivel, lidos.en.nivel);

  const novos = await AjustesDeEnvio.ler();
  const aplicadoAgora = await aplicar(conferir(emBloco({ en: { nivel: 'intermediario' } }), novos));
  await AjustesDeEnvio.salvar('en', { ...(await AjustesDeEnvio.ler()).en, deckName: 'Mexido' }, novos.en.versao + 1);
  const desfeito = await aplicar(aplicadoAgora.desfazer);
  assert.deepStrictEqual(desfeito, { ok: false, motivo: 'desatualizada', lang: 'en', desfazer: null }, 'Desfazer recusa o Idioma mudado depois');
  assert.strictEqual((await AjustesDeEnvio.ler()).en.nivel, 'intermediario');
}

(async () => {
  testeDoPrompt();
  testeDaRespostaLida();
  testeDaRespostaSemBloco();
  testeDoQueFicaDeFora();
  testeDoBaralhoRecusado();
  testeDoNivelQueAFrenteNaoAceita();
  testeDoQueNaoEConfiguracao();
  testeDoQueJaEstaGravado();
  testeDoBlocoQueNaoEOPrimeiro();
  await testeDeAplicarEDesfazer();
  await testeDoQueMudouDepois();
  console.log('ok: os Ajustes de envio por prompt leem a resposta, mostram o que muda, aplicam e desfazem');
})().catch(erro => { console.error(erro); process.exit(1); });
