'use strict';

const assert = require('assert');
const test = require('node:test');

const chamadas = [];

globalThis.PerpetualMiner = {
  textoDaVoz: (id, params) => (params ? `${id}${JSON.stringify(params)}` : id),
  ColunaDoChatGPT: { GERENCIAR_USO: 'https://chatgpt.com/settings/usage' },
  Veio: { elemento: () => ({}), mostrarToastDeSucesso: texto => chamadas.push(['toast', texto]) },
  Contexto: {},
  IDIOMAS: { INGLES: 'Inglês', RUSSO: 'Russo' },
  AbrirOAnki: {},
};
require('../painel/painel-envio-estado.js');
require('../painel/painel-envio-pedido.js');
require('../painel/painel-envio-cartao.js');
const { CartaoDoEnvio, PedidoDoEnvio, DesfechoDoEnvio, SituacaoDoEnvio } = globalThis.PerpetualMiner;
const { ESTADO, ESPERA } = SituacaoDoEnvio;

const envio = { id: 'e1', jobId: 'job-1', lang: 'en', ids: [1, 2] };
const estadoDoJob = { status: 'running', stage: 'generate_cards' };
const ESPERA_VAZIA = { escolheuAChave: false, naoDeuAChave: false, pedindoAChave: false, abrindoOAnki: false, naoAbriu: null, abrindoOPerfil: false, falhouOPerfil: false, asImagens: { escolheu: false, naoDeu: false, pedindo: false } };

const acoes = (deuCerto = false) => ({
  esquecerOEnvio: e => chamadas.push(['esquecer', e.id]),
  tentarDeNovo: async e => { chamadas.push(['tentarDeNovo', e.id]); return deuCerto; },
  usarAChave: e => chamadas.push(['pedirAChave', e.id]),
  gerarImagens: e => chamadas.push(['gerarImagens', e.id]),
  abrirOAnki: e => chamadas.push(['abrirOAnki', e.id]),
  abrirOPerfil: e => chamadas.push(['abrirOPerfil', e.id]),
});

const aVer = pedido => JSON.parse(JSON.stringify(pedido, (_, valor) => (typeof valor === 'function' ? 'ƒ' : valor)));
const pedirPara = (situacao, { falhou = false, estado = estadoDoJob, daEnvio = envio, espera = {}, deuCerto = false } = {}) => PedidoDoEnvio.de({ envio: daEnvio, situacao, estado, falhou, espera: { ...ESPERA_VAZIA, ...espera } }, acoes(deuCerto));

const FALHA_AO_CONTINUAR = { motivo: 'ENV-14.falha', rotulo: 'ENV-03.tentarDeNovo', foco: 'continuar', aoUsar: 'ƒ' };

test('um Envio sem Cartão no Anki ainda: o pedido é tentar de novo, com o motivo da causa', () => {
  for (const [causa, motivo] of [['semResposta', 'ENV-03.motivoSemResposta'], ['erro', 'ENV-03.motivo'], ['ajustes', 'ENV-03.motivoAjustes']]) {
    assert.deepStrictEqual(aVer(pedirPara({ estado: ESTADO.NAO_COMECOU, causa })), { motivo, rotulo: 'ENV-03.tentarDeNovo', foco: 'tentar', aoUsar: 'ƒ' });
  }
  chamadas.length = 0;
  pedirPara({ estado: ESTADO.NAO_COMECOU, causa: 'erro' }).aoUsar();
  assert.deepStrictEqual(chamadas, [['tentarDeNovo', 'e1']]);
});

test('o Envio que a Conexão não conhece e o que teve as Frases apagadas só pedem para esquecer, cada um com o seu motivo', () => {
  for (const [estado, motivo] of [[ESTADO.DESCONHECIDO, 'ENV-23.motivo'], [ESTADO.APAGADO, 'ENV-24.apagado']]) {
    assert.deepStrictEqual(aVer(pedirPara({ estado })), { motivo, rotulo: 'ENV-23.esquecer', foco: 'esquecer', aoUsar: 'ƒ' });
  }
  chamadas.length = 0;
  pedirPara({ estado: ESTADO.APAGADO }).aoUsar();
  assert.deepStrictEqual(chamadas, [['esquecer', 'e1']]);
});

const PARADO = { estado: ESTADO.PARADO };
const ABRIR_O_ANKI = { rotulo: 'ENV-13.continuar', foco: 'continuar', emAndamento: false, aoUsar: 'ƒ' };

test('o Envio parado pede Continuar envio, com a contagem e a frase do Anki fechado, e o clique manda a Remessa abrir o Anki', () => {
  const sem = pedirPara(PARADO);
  assert.deepStrictEqual(aVer(sem), { motivo: ['ENV-18.continua'], ...ABRIR_O_ANKI });
  const estado = { ...estadoDoJob, cards: { '1-1': { status: 'added' }, '1-2': { status: 'pending' } } };
  const dos = DesfechoDoEnvio.de(envio, estado).cartoes;
  assert.deepStrictEqual(aVer(pedirPara(PARADO, { estado }).motivo), dos.total ? [`ENV-18.contagem${JSON.stringify({ n: dos.prontos, total: dos.total })}`, 'ENV-18.continua'] : ['ENV-18.continua']);
  chamadas.length = 0;
  sem.aoUsar();
  assert.deepStrictEqual(chamadas, [['abrirOAnki', 'e1']]);
});

test('o Envio parado que terminou, ou que ainda não tem job, não pede nada', () => {
  assert.strictEqual(pedirPara(PARADO, { estado: { status: 'completed', stage: 'send_to_anki' } }), null);
  assert.strictEqual(pedirPara(PARADO, { daEnvio: { ...envio, jobId: null } }), null);
});

test('enquanto o Anki abre, o pedido diz Abrindo e fica em andamento; se não abriu, diz a fala da falha ou a frase padrão', () => {
  const abrindo = pedirPara(PARADO, { espera: { abrindoOAnki: true, naoAbriu: { causa: 'x' } } });
  assert.deepStrictEqual([abrindo.motivo, abrindo.emAndamento], [['ENV-16.abrindo'], true]);
  assert.deepStrictEqual(pedirPara(PARADO, { espera: { naoAbriu: { causa: 'x' } } }).motivo, ['ENV-18.continua', 'BRG-38.naoAbriu']);
  const fala = { texto: 'fala', toString: () => 'fala' };
  assert.deepStrictEqual(pedirPara(PARADO, { espera: { naoAbriu: { causa: 'x', fala } } }).motivo, ['ENV-18.continua', fala]);
});

test('esperando o teto do mês, o pedido diz o teto e leva a Custos; terminado, não pede', () => {
  const noTeto = { ...estadoDoJob, waiting: { reason: 'monthly_cap' } };
  const pedido = pedirPara({ estado: ESTADO.ESPERANDO, espera: ESPERA.TETO }, { estado: noTeto });
  assert.deepStrictEqual(aVer(pedido), { motivo: ['ENV-21.pausado', 'ENV-21.continua'], acoes: [{ rotulo: 'ENV-21.custos', foco: 'ver-custos', aoUsar: 'ƒ' }] });
  assert.strictEqual(pedirPara({ estado: ESTADO.ESPERANDO, espera: ESPERA.TETO }, { estado: { ...noTeto, status: 'completed' } }), null);
});

const NO_PLANO = { ...estadoDoJob, waiting: { reason: 'plan_limit' } };
const PLANO = { estado: ESTADO.ESPERANDO, espera: ESPERA.PLANO };

test('esperando o plano do ChatGPT, o pedido tem as três ações; sem estado do job não há pedido, só a falha ao retomar', () => {
  const pedido = pedirPara(PLANO, { estado: NO_PLANO });
  assert.deepStrictEqual(aVer(pedido.motivo), [`ENV-19.limite${JSON.stringify({ n: 0 })}`, 'ENV-19.continua']);
  assert.deepStrictEqual(pedido.acoes.map(a => [a.foco, a.href || null, a.emAndamento ?? null]), [
    ['gerenciar', 'https://chatgpt.com/settings/usage', null], ['usar-a-chave', null, false], ['tentar', null, null],
  ]);
  assert.strictEqual(pedirPara(PLANO, { estado: null }), null);
  assert.deepStrictEqual(aVer(pedirPara(PLANO, { estado: null, falhou: true })), FALHA_AO_CONTINUAR);
  assert.strictEqual(pedirPara(PLANO, { estado: { ...NO_PLANO, status: 'completed' } }), null);
});

test('as ações do limite: tentar de novo continua o Envio, usar a chave pede a chave; a falha ao continuar ou a chave que não deu mudam a frase', () => {
  const pedido = pedirPara(PLANO, { estado: NO_PLANO, falhou: true });
  chamadas.length = 0;
  pedido.acoes[2].aoUsar();
  pedido.acoes[1].aoUsar();
  assert.deepStrictEqual([pedido.motivo[1], chamadas], ['ENV-14.falha', [['tentarDeNovo', 'e1'], ['pedirAChave', 'e1']]]);
  assert.strictEqual(pedirPara(PLANO, { estado: NO_PLANO, espera: { naoDeuAChave: true } }).motivo[1], 'ENV-14.falha');
});

test('quem pediu a chave fica em andamento, e depois que a Conexão aceitou o limite some do cartão', () => {
  assert.strictEqual(pedirPara(PLANO, { estado: NO_PLANO, espera: { pedindoAChave: true } }).acoes[1].emAndamento, true);
  assert.strictEqual(pedirPara(PLANO, { estado: NO_PLANO, espera: { escolheuAChave: true } }), null);
});

const SEM_FOTOS = { ...estadoDoJob, stage: 'generate_images', waiting: { reason: 'photo_quota' } };
const FOTOS = { estado: ESTADO.ESPERANDO, espera: ESPERA.FOTOS };
const asImagens = mudanca => ({ estado: SEM_FOTOS, espera: { asImagens: { ...ESPERA_VAZIA.asImagens, ...mudanca } } });

test('sem fotos grátis, o pedido avisa e só o clique em gerar imagens paga por elas', () => {
  chamadas.length = 0;
  const pedido = pedirPara(FOTOS, { estado: SEM_FOTOS });
  assert.deepStrictEqual(aVer(pedido), { motivo: ['ENV-25.acabaram', 'ENV-25.continua'], acoes: [{ rotulo: 'ENV-25.gerar', foco: 'gerar-imagens', emAndamento: false, aoUsar: 'ƒ' }] });
  assert.deepStrictEqual(chamadas, []);
  pedido.acoes[0].aoUsar();
  assert.deepStrictEqual(chamadas, [['gerarImagens', 'e1']]);
});

test('gerar imagens: em andamento enquanto pede, a falha muda a frase, e o aviso some quando a Conexão aceita ou o Envio termina', () => {
  assert.strictEqual(pedirPara(FOTOS, asImagens({ pedindo: true })).acoes[0].emAndamento, true);
  assert.strictEqual(pedirPara(FOTOS, asImagens({ naoDeu: true })).motivo[1], 'ENV-14.falha');
  assert.strictEqual(pedirPara(FOTOS, asImagens({ escolheu: true })), null);
  assert.strictEqual(pedirPara(FOTOS, { estado: { ...SEM_FOTOS, status: 'completed' } }), null);
});

test('esperando o perfil marcado do Anki, o pedido é abrir o perfil; se abrir falhou, o motivo diz a falha', () => {
  const situacao = { estado: ESTADO.ESPERANDO, espera: ESPERA.OUTRO_PERFIL };
  const estado = { ...estadoDoJob, waiting: { profile: 'Beto', marked: 'Ana' } };
  const pedido = pedirPara(situacao, { estado });
  assert.deepStrictEqual(aVer(pedido), { motivo: 'ENV-17.espera{"aberto":"Beto"}', rotulo: 'ENV-17.abrir{"perfil":"Ana"}', foco: 'abrir-perfil', aoUsar: 'ƒ' });
  assert.strictEqual(pedirPara(situacao, { estado, espera: { falhouOPerfil: true } }).motivo, 'ENV-17.falha{"aberto":"Beto"}');
  chamadas.length = 0;
  pedido.aoUsar();
  assert.deepStrictEqual(chamadas, [['abrirOPerfil', 'e1']]);
});

test('esperando um perfil que sumiu, o pedido é escolher outro perfil', () => {
  const pedido = pedirPara({ estado: ESTADO.ESPERANDO, espera: ESPERA.PERFIL_SUMIU }, { estado: { ...estadoDoJob, waiting: { profile: null, marked: 'Ana' } } });
  assert.deepStrictEqual(aVer(pedido), { motivo: 'ENV-17.sumiu{"perfil":"Ana"}', rotulo: 'ENV-17.escolher', foco: 'escolher-perfil', aoUsar: 'ƒ' });
});

test('esperando o Anki sem aviso, só o motivo da demora, sem ação', () => {
  assert.deepStrictEqual(pedirPara({ estado: ESTADO.ESPERANDO, espera: ESPERA.ANKI }), { motivo: 'ENV-22.demora' });
});

const TENTAR = { rotulo: 'ENV-03.tentarDeNovo', foco: 'continuar', aoUsar: 'ƒ' };
const COM_O_MOTIVO = [
  ['sem motivo que o painel diga', null, TENTAR],
  ['de um motivo desconhecido', 'qualquer_coisa', TENTAR],
  ['de um motivo da OpenAI que se resolve tentando de novo', 'openai_rate_limited', { motivo: 'ONB-23.motivoOpenAI', ligacao: null, ...TENTAR }],
  ['da chave que falta', 'openai_key_missing', { motivo: 'ONB-23.motivoSemChave', rotulo: 'ONB-23.trocarAChave', foco: 'usar-chave', aoUsar: 'ƒ' }],
  ['do ChatGPT sem entrar', 'chatgpt_signed_out', { motivo: 'CFG-46.noEnvio', rotulo: 'CFG-46.abrir', foco: 'usar-chave', aoUsar: 'ƒ' }],
  ['do ChatGPT que não serve', 'chatgpt_not_eligible', { motivo: 'CFG-35.erroChatgptNaoServe', rotulo: 'CFG-35.erroChatgptUsarChave', foco: 'usar-chave', aoUsar: 'ƒ' }],
  ['do limite do ChatGPT', 'chatgpt_usage_limit', { motivo: 'ENV-20.limite', ligacao: 'CFG-35.chatgptGerenciar', ...TENTAR }],
];

test('o Envio concluído em parte ou não concluído pede o que o motivo manda; sem motivo, tentar de novo', () => {
  for (const estado of [ESTADO.EM_PARTE, ESTADO.NAO_CONCLUIDO]) {
    for (const [nome, motivo, esperado] of COM_O_MOTIVO) {
      assert.deepStrictEqual(aVer(pedirPara({ estado, motivo })), esperado, `${estado} ${nome}`);
    }
  }
});

test('o Envio concluído em parte ou não concluído que já foi retomado e falhou diz a falha; o que não se retoma não pede nada, a menos que a retomada tenha falhado', () => {
  for (const estado of [ESTADO.EM_PARTE, ESTADO.NAO_CONCLUIDO]) {
    assert.deepStrictEqual(aVer(pedirPara({ estado, motivo: 'openai_key_missing' }, { falhou: true })), FALHA_AO_CONTINUAR);
    assert.strictEqual(pedirPara({ estado, motivo: 'openai_key_missing', apagadas: true }), null);
    assert.deepStrictEqual(aVer(pedirPara({ estado, motivo: 'openai_key_missing', apagadas: true }, { falhou: true })), FALHA_AO_CONTINUAR);
  }
});

test('o cartão avisa com o toast só o que deu certo: tentar de novo que a Remessa aceitou e o Anki que abriu', async () => {
  const resposta = { tentar: false, abrir: null, chave: { ok: true } };
  const remessa = { tentarDeNovo: async () => resposta.tentar, abrirOAnki: async () => resposta.abrir, usarAChave: async () => resposta.chave };
  const { acoes } = CartaoDoEnvio.criar({ remessa });
  chamadas.length = 0;
  await acoes.tentarDeNovo(envio);
  await acoes.abrirOAnki(envio);
  assert.deepStrictEqual(chamadas, []);
  Object.assign(resposta, { tentar: true, abrir: 'Anki aberto' });
  await acoes.tentarDeNovo(envio);
  await acoes.abrirOAnki(envio);
  assert.deepStrictEqual(chamadas, [['toast', 'ENV-14.sucesso'], ['toast', 'Anki aberto']]);
});

test('o nome da etapa traduz a etapa conhecida e devolve nulo para a que não conhece', () => {
  assert.deepStrictEqual(['generate_audio', 'queued', 'x'].map(CartaoDoEnvio.nomeDaEtapa), ['gerandoAudio', 'naFila', null]);
});

test('nos estados sem pedido, só a falha ao retomar faz o pedido de tentar de novo', () => {
  for (const estado of [ESTADO.CRIANDO, ESTADO.NA_FILA, ESTADO.ANDANDO, ESTADO.CONCLUIDO]) {
    assert.strictEqual(pedirPara({ estado }), null, estado);
    assert.deepStrictEqual(aVer(pedirPara({ estado }, { falhou: true })), FALHA_AO_CONTINUAR, estado);
  }
});

test('a falha ao retomar não muda o pedido dos estados que têm o seu', () => {
  const sem = { estado: ESTADO.NAO_COMECOU, causa: 'erro' };
  assert.deepStrictEqual(aVer(pedirPara(sem, { falhou: true })), aVer(pedirPara(sem)));
  assert.deepStrictEqual(aVer(pedirPara({ estado: ESTADO.DESCONHECIDO }, { falhou: true })), aVer(pedirPara({ estado: ESTADO.DESCONHECIDO })));
  assert.deepStrictEqual(aVer(pedirPara({ estado: ESTADO.ESPERANDO, espera: ESPERA.ANKI }, { falhou: true })), { motivo: 'ENV-22.demora' });
});

test('os onze estados da situação estão cobertos acima', () => {
  assert.strictEqual(Object.values(ESTADO).length, 11);
});
