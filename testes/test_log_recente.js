'use strict';

const assert = require('assert');
const { carregarORelato } = require('./apoio-do-relato');

const PerpetualMiner = carregarORelato(['log-recente', 'log-recente-gravado', 'log-recente-do-contexto']);
const { LogRecente, LogRecenteGravado, LogRecenteDoContexto, RelatoMontagem } = PerpetualMiner;
const ID = 'abcdefghijklmnopabcdefghijklmnop';
const SEGUNDO = 1000;

const erro = (arquivo, linha, extras = {}) => ({ contexto: 'painel', nome: 'TypeError', arquivo, linha, mensagem: 'x', quando: 1000, ...extras });
const vazio = () => ({ erros: [], trilha: [] });

{
  let anel = [];
  for (let i = 0; i < 3; i += 1) anel = LogRecente.somarErro(anel, erro('painel/painel.js', 10, { quando: 1000 + i }));
  assert.strictEqual(anel.length, 1, 'o mesmo erro não ocupa mais lugares');
  assert.strictEqual(anel[0].vezes, 3);
  assert.strictEqual(anel[0].quando, 1002);
  assert.match(anel[0].id, /^e-[0-9a-f]{4}$/);

  const idAntes = anel[0].id;
  anel = LogRecente.somarErro(anel, erro('painel/painel.js', 10, { quando: 5000 }));
  assert.strictEqual(anel[0].id, idAntes, 'o id do erro não muda quando ele se repete');

  let cheio = [];
  for (let linha = 1; linha <= 21; linha += 1) cheio = LogRecente.somarErro(cheio, erro('lib/a.js', linha));
  assert.strictEqual(cheio.length, 20);
  assert.deepStrictEqual(cheio.map(item => item.linha), Array.from({ length: 20 }, (_, i) => i + 2), 'o 21º tira o mais velho');
  assert.strictEqual(new Set(cheio.map(item => item.id)).size, 20, 'os ids são únicos');

  const repetido = LogRecente.somarErro(cheio, erro('lib/a.js', 2));
  assert.strictEqual(repetido.length, 20);
  assert.strictEqual(repetido.at(-1).linha, 2, 'o que se repete vira o último erro');
  assert.strictEqual(repetido.at(-1).vezes, 2);

  assert.deepStrictEqual(LogRecente.somarErro([], { contexto: 'site', nome: 'x', quando: 1 }), [], 'contexto fora da lista não entra');
  assert.strictEqual(LogRecente.somarErro([], erro('lib/a.js', 1, { mensagem: 'm'.repeat(5000) }))[0].mensagem.length, LogRecente.LIMITE_DA_MENSAGEM);
}

{
  let trilha = [];
  for (let i = 0; i < 40; i += 1) trilha = LogRecente.somarPasso(trilha, { tipo: 'tela', codigo: `painel/anki/${i}`, quando: i * 5 * SEGUNDO });
  assert.strictEqual(trilha.length, 30);
  assert.strictEqual(trilha[0].codigo, 'painel/anki/10');

  const colado = LogRecente.somarPasso(LogRecente.somarPasso([], { tipo: 'acao', codigo: 'MINERAR ok', quando: 1000 }), { tipo: 'acao', codigo: 'MINERAR ok', quando: 1100 });
  assert.strictEqual(colado.length, 1, 'o mesmo passo em menos de um segundo é um só');
  assert.strictEqual(LogRecente.somarPasso([], { tipo: 'coisa', codigo: 'x', quando: 1 }).length, 0, 'tipo fora da lista não entra');
}

{
  const lido = LogRecente.lerAnel([{ id: 'e-0001', ...erro('lib/a.js', 1) }, { id: 'lixo', ...erro('lib/a.js', 2) }, null, 'x']);
  assert.deepStrictEqual(lido.map(item => item.id), ['e-0001']);
  assert.deepStrictEqual(LogRecente.lerTrilha('nada'), []);
}

{
  const daExtensao = { type: 'error', error: Object.assign(new TypeError('quebrou'), { stack: `TypeError: quebrou\n    at f (chrome-extension://${ID}/lib/mineracao.js:42:7)\n    at g (chrome-extension://${ID}/content.js:9:1)` }) };
  const doSite = { type: 'error', error: Object.assign(new TypeError('do site'), { stack: 'TypeError: do site\n    at f (https://exemplo.com/app.js:10:3)' }) };
  const deOutraExtensao = { type: 'error', error: Object.assign(new Error('outra'), { stack: `Error: outra\n    at f (chrome-extension://${'z'.repeat(32).replace(/z/g, 'q')}/lib/x.js:1:1)` }) };
  const semPilha = { type: 'error', message: 'Script error.', filename: 'https://exemplo.com/a.js', lineno: 3, colno: 4 };
  const noContexto = { contexto: 'pagina', idDaExtensao: ID, soDaExtensao: true, agora: 7 };

  assert.deepStrictEqual(LogRecente.doEvento(daExtensao, noContexto), { contexto: 'pagina', nome: 'TypeError', arquivo: 'lib/mineracao.js', linha: 42, mensagem: 'quebrou', quando: 7 });
  for (const alheio of [doSite, deOutraExtensao, semPilha]) assert.strictEqual(LogRecente.doEvento(alheio, noContexto), null, 'erro que não é do pacote não entra no script de conteúdo');

  const rejeicao = { type: 'unhandledrejection', reason: Object.assign(new RangeError('negou'), { stack: `RangeError: negou\n    at h (chrome-extension://${ID}/painel/painel.js:5:5)` }) };
  assert.strictEqual(LogRecente.doEvento(rejeicao, { ...noContexto, contexto: 'painel', soDaExtensao: false }).nome, 'RangeError');

  const semQuadro = LogRecente.doEvento({ type: 'unhandledrejection', reason: 'texto solto' }, { ...noContexto, contexto: 'painel', soDaExtensao: false });
  assert.deepStrictEqual([semQuadro.arquivo, semQuadro.linha, semQuadro.mensagem], [null, null, 'texto solto']);
}

(async () => {
  const dados = {};
  const escritas = [];
  const armazenamento = {
    get: async chaves => Object.fromEntries(chaves.filter(chave => chave in dados).map(chave => [chave, dados[chave]])),
    set: async novos => { escritas.push(Object.keys(novos)); Object.assign(dados, novos); },
  };
  const gravado = LogRecenteGravado.criar({ armazenamento });
  assert.strictEqual(await gravado.gravar({ erros: [erro('lib/a.js', 1)] }), true);
  assert.strictEqual(await gravado.gravar({ erros: [erro('lib/a.js', 1)], trilha: [{ tipo: 'acao', codigo: 'MINERAR ok', quando: 5 }] }), true);
  assert.deepStrictEqual(escritas, [['pm_log_erros'], ['pm_log_erros', 'pm_log_trilha']]);
  const { erros, trilha } = await gravado.ler();
  assert.strictEqual(erros[0].vezes, 2);
  assert.strictEqual(trilha.length, 1);

  const quebrado = LogRecenteGravado.criar({ armazenamento: { get: async () => ({}), set: async () => { throw new Error('quota'); } } });
  assert.strictEqual(await quebrado.gravar({ erros: [erro('lib/a.js', 1)] }), false, 'falhar ao gravar devolve falso, não lança');
  assert.deepStrictEqual(await LogRecenteGravado.criar({ armazenamento: { get: async () => { throw new Error('fora'); }, set: async () => {} } }).ler(), vazio());

  const tarefas = [];
  const relogio = { depois: fazer => { tarefas.push(fazer); return tarefas.length; }, cancelar: () => {} };
  const lotes = [];
  const contexto = LogRecenteDoContexto.criar({ contexto: 'painel', idDaExtensao: ID, relogio, armazenamento, agora: () => 9000 });
  const original = armazenamento.set;
  armazenamento.set = async novos => { lotes.push(novos); return original(novos); };
  for (let i = 0; i < 50; i += 1) contexto.tela('painel/frases');
  contexto.acao('MINERAR', 'falhou');
  contexto.mensagem('MIN-03');
  assert.strictEqual(tarefas.length, 1, 'uma espera só, não uma gravação por chamada');
  assert.strictEqual(lotes.length, 0, 'nada é gravado antes da espera');
  await tarefas[0]();
  assert.strictEqual(lotes.length, 1);
  const visto = await contexto.ler();
  assert.deepStrictEqual(visto.trilha.slice(1).map(passo => `${passo.tipo} ${passo.codigo}`), ['tela painel/frases', 'acao MINERAR falhou', 'mensagem MIN-03']);

  const semArmazenamento = LogRecenteDoContexto.criar({ contexto: 'pagina', idDaExtensao: ID, relogio, enviar: async () => { throw new Error('sem service worker'); }, agora: () => 1 });
  semArmazenamento.mensagem('MIN-03');
  await assert.doesNotReject(tarefas.at(-1)());

  const log = {
    erros: [{ id: 'e-7f3a', ...erro('lib/a.js', 4, { vezes: 1, quando: 90 * SEGUNDO, mensagem: 'falhou em https://site.com/x?token=1 com ana@exemplo.com' }) }],
    trilha: [
      { tipo: 'tela', codigo: 'painel/frases', quando: 58 * SEGUNDO },
      { tipo: 'acao', codigo: 'MINERAR falhou', quando: 92 * SEGUNDO },
      { tipo: 'mensagem', codigo: 'MIN-03', quando: 92 * SEGUNDO },
      { tipo: 'tela', codigo: 'https://site.com/segredo', quando: 95 * SEGUNDO },
      { tipo: 'acao', codigo: 'APAGAR_TUDO ok', quando: 95 * SEGUNDO },
    ],
  };
  const relato = RelatoMontagem.montar({ instalacao: 'i', descricao: '', origem: { tela: 'painel/frases', por: 'lugar-fixo' }, ambiente: {}, fontes: { log }, agora: 100 * SEGUNDO });
  const noFio = JSON.parse(JSON.stringify(relato));
  assert.deepStrictEqual(noFio.publico.erros, [{ contexto: 'painel', nome: 'TypeError', arquivo: 'lib/a.js', linha: 4, vezes: 1, quando: '1970-01-01T00:01Z', fundo: true }]);
  assert.strictEqual(noFio.publico.idDoUltimoErro, 'e-7f3a');
  assert.deepStrictEqual(noFio.publico.trilha, [
    { ha: 42, tipo: 'tela', codigo: 'painel/frases' },
    { ha: 8, tipo: 'acao', codigo: 'MINERAR', resultado: 'falhou' },
    { ha: 8, tipo: 'mensagem', codigo: 'MIN-03' },
  ]);
  assert.doesNotMatch(JSON.stringify(noFio.publico), /falhou em|exemplo|site\.com/, 'nenhuma mensagem na parte pública');
  assert.deepStrictEqual(noFio.privado, { mensagensDosErros: ['falhou em com'] });

  const comOClique = cliqueEm => JSON.parse(JSON.stringify(RelatoMontagem.montar({ instalacao: 'i', descricao: '', origem: { tela: 'painel/frases', por: 'lugar-fixo' }, ambiente: {}, fontes: { log }, agora: 100 * SEGUNDO, cliqueEm }))).publico.erros.map(({ fundo }) => fundo);
  assert.deepStrictEqual(comOClique(91 * SEGUNDO), [true], 'um erro de antes do clique em Reportar é de fundo');
  assert.deepStrictEqual(comOClique(90 * SEGUNDO), [false], 'um erro do mesmo instante do clique, ou de depois, é ligado ao relato');
  assert.deepStrictEqual(comOClique(10 * SEGUNDO), [false], 'um erro de depois do clique é ligado ao relato');
  assert.deepStrictEqual(comOClique(undefined), [true], 'sem o momento do clique, nenhum erro vale como ligado (o relato nunca inventa ligação)');
  assert.deepStrictEqual(comOClique('ontem'), [true], 'um momento do clique que não é número vale como ausente');
  assert.deepStrictEqual(comOClique(Number.NaN), [true], 'NaN vale como ausente');
  const doisErros = { erros: [{ id: 'e-0001', ...erro('lib/velho.js', 1, { quando: 40 * SEGUNDO, mensagem: 'a' }) }, { id: 'e-0002', ...erro('lib/novo.js', 2, { quando: 95 * SEGUNDO, mensagem: 'b' }) }], trilha: [] };
  const misto = RelatoMontagem.montar({ instalacao: 'i', descricao: '', origem: {}, ambiente: {}, fontes: { log: doisErros }, agora: 100 * SEGUNDO, cliqueEm: 60 * SEGUNDO });
  assert.deepStrictEqual(misto.publico.erros.map(({ arquivo, fundo }) => [arquivo, fundo]), [['lib/velho.js', true], ['lib/novo.js', false]], 'cada erro leva a sua marca, na ordem do anel');

  const limpo = JSON.parse(JSON.stringify(RelatoMontagem.montar({ instalacao: 'i', descricao: '', origem: {}, ambiente: {}, fontes: {}, agora: 0 })));
  assert.deepStrictEqual([limpo.publico.erros, limpo.publico.trilha, limpo.publico.idDoUltimoErro, limpo.privado], [[], [], undefined, { mensagensDosErros: [] }]);
  const { validar } = await import('../relato/worker/src/validar.mjs');
  const { ESQUEMA_DO_RELATO } = await import('../relato/worker/src/esquema.mjs');
  const ambiente = { versao: '5.0.1', idioma: 'pt-BR', tema: 'escuro', janela: { largura: 1280, altura: 800 }, agente: 'Chrome/131.0.0.0 Windows' };
  const completo = JSON.parse(JSON.stringify(RelatoMontagem.montar({ instalacao: 'instalacao-1', descricao: '', origem: { tela: 'painel/frases', por: 'lugar-fixo' }, ambiente, fontes: { log }, agora: 100 * SEGUNDO })));
  const aceito = validar(completo, ESQUEMA_DO_RELATO);
  assert.deepStrictEqual([aceito.publico.erros, aceito.publico.trilha, aceito.publico.idDoUltimoErro, aceito.privado], [completo.publico.erros, completo.publico.trilha, completo.publico.idDoUltimoErro, completo.privado], 'o Worker aceita o anel, a trilha e as mensagens sem descartar nada');
  console.log('ok log recente');
})().catch(falha => { console.error(falha); process.exit(1); });
