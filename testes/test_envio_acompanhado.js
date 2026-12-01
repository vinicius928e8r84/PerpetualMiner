'use strict';

const assert = require('assert');

globalThis.PerpetualMiner = {};
require('../lib/pedido-ao-anki.js');
require('../painel/painel-envio-estado.js');
const { ConversaComOAnki, EnvioAcompanhado, SituacaoDoEnvio } = globalThis.PerpetualMiner;
const { ESTADO } = SituacaoDoEnvio;

const JOB = 'c7d1e2f3-4a5b-4c6d-8e7f-9a0b1c2d3e4f';
const vez = () => new Promise(resolve => setImmediate(resolve));
const FIM = ['completed', 'partial', 'failed'];

const json = (code, corpo) => ({ status: code, texto: JSON.stringify(corpo) });
const acabou = estado => FIM.includes(estado.status);
const foiApagado = estado => estado.wiped || estado.lastError === 'frases_apagadas';

function criarOEnvio(envios, jobId) {
  const estado = envios.get(jobId);
  if (estado) return json(201, { jobId, status: estado.status });
  envios.set(jobId, { status: 'queued', stage: 'queued', progress: {}, lastError: null, wiped: false });
  return json(201, { jobId, status: 'queued' });
}

function tentarDeNovoNoEnvio(envios, jobId, estado) {
  if (foiApagado(estado)) return json(409, { error: 'job_wiped' });
  if (!acabou(estado)) return json(200, { jobId, status: estado.status });
  envios.set(jobId, { ...estado, status: 'queued', stage: 'queued', progress: {}, lastError: null });
  return json(200, { jobId, status: 'queued' });
}

function usarAChaveNoEnvio(envios, jobId, estado, chave) {
  if (acabou(estado) || estado.wiped) return json(409, { error: 'job_finished' });
  if (!chave) return json(409, { error: 'openai_key_missing' });
  const { waiting, ...resto } = estado;
  envios.set(jobId, { ...resto, usingKey: true });
  return json(200, { jobId, status: estado.status });
}

const ROTAS_DE_UM_ENVIO = {
  '/jobs/get': (_envios, jobId, estado) => json(200, { job: { jobId }, state: { jobId, ...estado } }),
  '/jobs/usar-a-chave': usarAChaveNoEnvio,
  '/jobs/retry': tentarDeNovoNoEnvio,
};

function responderComoAConexao(envios, caminho, jobId, chave) {
  if (caminho === '/jobs') return criarOEnvio(envios, jobId);
  const estado = envios.get(jobId);
  if (!estado) return json(404, { error: 'job_not_found' });
  const rota = ROTAS_DE_UM_ENVIO[caminho];
  return rota ? rota(envios, jobId, estado, chave) : json(404, { error: 'not_found' });
}

function conexaoDeMentira({ status = 'partial', lastError = 'openai_rate_limited', wiped = false, criado = true, chave = true } = {}) {
  const envios = new Map(criado ? [[JOB, { status, stage: status, progress: {}, lastError, wiped }]] : []);
  const pedidos = [];
  const corpos = [];
  const seguradas = new Map();
  const respostas = new Map();

  function responder(caminho, { jobId }) {
    if (respostas.has(caminho)) return respostas.get(caminho)();
    return responderComoAConexao(envios, caminho, jobId, chave);
  }

  async function transporte(pedido) {
    pedidos.push(pedido.caminho);
    corpos.push(pedido);
    const portao = seguradas.get(pedido.caminho);
    if (portao) {
      seguradas.delete(pedido.caminho);
      await portao.solta;
    }
    return responder(pedido.caminho, pedido.corpo);
  }

  return {
    conversa: ConversaComOAnki.criar({ transporte, sinalDoPrazo: () => undefined }),
    pedidos: caminho => pedidos.filter(c => c === caminho).length,
    corposDe: caminho => corpos.filter(p => p.caminho === caminho).map(p => p.corpo),
    estado: () => envios.get(JOB),
    mudar: mudanca => envios.set(JOB, { ...envios.get(JOB), ...mudanca }),
    esquecer: () => envios.delete(JOB),
    responderSempre: (caminho, resposta) => respostas.set(caminho, resposta),
    voltar: caminho => respostas.delete(caminho),
    segurar(caminho) {
      let soltar;
      const solta = new Promise(resolve => { soltar = resolve; });
      seguradas.set(caminho, { solta });
      return soltar;
    },
  };
}

function relogioManual() {
  const fila = [];
  const intervalos = [];
  return {
    esperar: ms => {
      intervalos.push(ms);
      return new Promise(resolve => fila.push(resolve));
    },
    intervalos: () => intervalos,
    esperando: () => fila.length,
    async passar() {
      assert.ok(fila.length, 'o módulo não está esperando a próxima leitura');
      fila.shift()();
      await vez();
    },
  };
}

function acompanharNaMentira(conexao, alvo = { jobId: JOB }, opcoes = {}) {
  const relogio = relogioManual();
  const envio = EnvioAcompanhado.acompanhar(alvo, { conversa: conexao.conversa, esperar: relogio.esperar, ...opcoes });
  const vistas = [];
  const lidos = [];
  envio.aoMudar((situacao, lido) => { vistas.push(situacao); lidos.push(lido); });
  return { envio, relogio, vistas, lidos, estados: () => vistas.map(s => s.estado) };
}

async function acompanharJaNaFila(conexao) {
  const acompanhado = acompanharNaMentira(conexao);
  await acompanhado.envio.tentarDeNovo();
  await vez();
  return acompanhado;
}

async function doisPedidosComOPrimeiroNoAr(conexao, rota, pedir) {
  const soltar = conexao.segurar(rota);
  const primeiro = pedir();
  const segundo = pedir();
  await vez();
  soltar();
  return [await primeiro, await segundo];
}

async function largarComOPedidoNoAr(conexao, envio, rota, pedir) {
  const soltar = conexao.segurar(rota);
  const pedido = pedir();
  await vez();
  envio.largar();
  soltar();
  return pedido;
}

const SEM_RESPOSTA = () => { throw new Error('Failed to fetch'); };

async function doisCliquesAntesDaRespostaSaoUmPedidoSo() {
  const conexao = conexaoDeMentira();
  const { envio } = acompanharNaMentira(conexao);
  const [primeiro, segundo] = await doisPedidosComOPrimeiroNoAr(conexao, '/jobs/retry', () => envio.tentarDeNovo());
  assert.deepStrictEqual(primeiro, { ok: true });
  assert.deepStrictEqual(segundo, { ok: true });
  assert.strictEqual(conexao.pedidos('/jobs/retry'), 1);
  envio.largar();
}

async function oEnvioJaNaFilaTambemEOk() {
  const conexao = conexaoDeMentira({ status: 'running', lastError: null });
  const { envio, estados } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.tentarDeNovo(), { ok: true });
  await vez();
  assert.deepStrictEqual(estados(), [ESTADO.ANDANDO]);
  envio.largar();
}

async function o409JobWipedViraApagadoESemLeitura() {
  const conexao = conexaoDeMentira({ wiped: true });
  const { envio, relogio } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.tentarDeNovo(), { apagado: true });
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.strictEqual(relogio.esperando(), 0);
  assert.strictEqual(envio.situacao(), null);
}

async function aFalhaDizOPedidoEACausaESemLeitura() {
  const conexao = conexaoDeMentira();
  conexao.responderSempre('/jobs/retry', () => ({ status: 500, texto: '{"error":"retry_failed"}' }));
  const { envio } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.tentarDeNovo(), { falha: `POST /jobs/retry ${JOB} · HTTP 500 · retry_failed` });

  conexao.responderSempre('/jobs/retry', SEM_RESPOSTA);
  assert.deepStrictEqual(await envio.tentarDeNovo(), { falha: `POST /jobs/retry ${JOB} · Failed to fetch` });
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);

  conexao.voltar('/jobs/retry');
  assert.deepStrictEqual(await envio.tentarDeNovo(), { ok: true });
  assert.strictEqual(conexao.pedidos('/jobs/retry'), 3);
  envio.largar();
}

async function acompanhaAteOFimEPara() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, vistas, estados } = acompanharNaMentira(conexao);
  assert.strictEqual(envio.situacao(), null);
  await envio.tentarDeNovo();
  await vez();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA]);

  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA], 'a mesma situação não avisa de novo');

  conexao.mudar({ status: 'running', stage: 'generate_cards', progress: { done: 1, total: 2 } });
  await relogio.passar();
  conexao.mudar({ progress: { done: 2, total: 2 } });
  await relogio.passar();
  conexao.mudar({ status: 'completed', stage: 'completed', progress: {} });
  await relogio.passar();

  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.ANDANDO, ESTADO.ANDANDO, ESTADO.CONCLUIDO]);
  assert.deepStrictEqual(vistas.slice(1, 3).map(s => [s.etapa, s.feitos, s.total]), [['generate_cards', 1, 2], ['generate_cards', 2, 2]]);
  assert.deepStrictEqual(envio.situacao(), { estado: ESTADO.CONCLUIDO });
  assert.strictEqual(relogio.esperando(), 0, 'no fim o módulo para de ler');
  assert.strictEqual(conexao.pedidos('/jobs/get'), 5);
}

async function asFrasesApagadasNoMeioTerminamComoApagado() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  conexao.mudar({ status: 'failed', stage: 'failed', lastError: 'frases_apagadas', wiped: true });
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.APAGADO]);
  assert.strictEqual(relogio.esperando(), 0);
}

async function oEnvioQueAConexaoNaoConheceEDesconhecidoEPara() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  conexao.esquecer();
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.DESCONHECIDO]);
  assert.strictEqual(relogio.esperando(), 0);
}

async function aLeituraSemRespostaNaoMudaNadaELeDeNovo() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  conexao.responderSempre('/jobs/get', SEM_RESPOSTA);
  await relogio.passar();
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA]);
  assert.deepStrictEqual(envio.situacao().estado, ESTADO.NA_FILA);

  conexao.voltar('/jobs/get');
  conexao.mudar({ status: 'completed', stage: 'completed' });
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.CONCLUIDO]);
}

async function largarIgnoraARespostaTardiaEPara() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  const soltar = conexao.segurar('/jobs/get');
  conexao.mudar({ status: 'completed', stage: 'completed' });
  await relogio.passar();
  envio.largar();
  soltar();
  await vez();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA]);
  assert.strictEqual(relogio.esperando(), 0);
}

async function largarComOPedidoNoArNaoComecaALer() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = acompanharNaMentira(conexao);
  const pedido = largarComOPedidoNoAr(conexao, envio, '/jobs/retry', () => envio.tentarDeNovo());
  assert.deepStrictEqual(await pedido, { ok: true });
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.deepStrictEqual(estados(), []);
  assert.strictEqual(relogio.esperando(), 0);
}

async function tirarOOuvinteParaDeAvisar() {
  const conexao = conexaoDeMentira();
  const relogio = relogioManual();
  const envio = EnvioAcompanhado.acompanhar({ jobId: JOB }, { conversa: conexao.conversa, esperar: relogio.esperar });
  const vistas = [];
  const tirar = envio.aoMudar(situacao => vistas.push(situacao.estado));
  await envio.tentarDeNovo();
  await vez();
  tirar();
  conexao.mudar({ status: 'completed', stage: 'completed' });
  await relogio.passar();
  assert.deepStrictEqual(vistas, [ESTADO.NA_FILA]);
  assert.deepStrictEqual(envio.situacao(), { estado: ESTADO.CONCLUIDO });
}

async function tentarDeNovoDepoisDoFimAcompanhaOutraVez() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  conexao.mudar({ status: 'partial', stage: 'partial', lastError: 'cards_failed' });
  await relogio.passar();
  assert.strictEqual(relogio.esperando(), 0);

  assert.deepStrictEqual(await envio.tentarDeNovo(), { ok: true });
  await vez();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.EM_PARTE, ESTADO.NA_FILA]);
  assert.strictEqual(relogio.esperando(), 1);
  envio.largar();
}

async function oSegundoAcompanhamentoComALeituraSemRespostaSegueLendo() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = await acompanharJaNaFila(conexao);
  conexao.mudar({ status: 'partial', stage: 'partial', lastError: 'cards_failed' });
  await relogio.passar();
  assert.strictEqual(relogio.esperando(), 0);

  conexao.responderSempre('/jobs/get', SEM_RESPOSTA);
  assert.deepStrictEqual(await envio.tentarDeNovo(), { ok: true });
  await vez();
  assert.strictEqual(relogio.esperando(), 1, 'a situação do fim anterior não encerra o novo acompanhamento');

  conexao.voltar('/jobs/get');
  conexao.mudar({ status: 'completed', stage: 'completed' });
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.NA_FILA, ESTADO.EM_PARTE, ESTADO.CONCLUIDO]);
  assert.strictEqual(relogio.esperando(), 0);
}

async function oPadraoLeACadaDoisSegundosPelaConversaDoPainel() {
  assert.strictEqual(EnvioAcompanhado.INTERVALO_MS, 2000);
  assert.throws(() => EnvioAcompanhado.acompanhar({}), /jobId/);
}

const ESPERANDO_O_PLANO = { status: 'running', stage: 'generate_cards', lastError: null, waiting: { reason: 'plan_limit' }, progress: { done: 3, total: 10 } };

async function usarAChaveSegueOEnvioPelaChaveEAcompanhaAteOFim() {
  const conexao = conexaoDeMentira();
  conexao.mudar(ESPERANDO_O_PLANO);
  const { envio, relogio, estados } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.usarAChave(), { ok: true });
  await vez();
  assert.strictEqual(conexao.estado().usingKey, true);
  assert.strictEqual(conexao.estado().waiting, undefined);
  assert.deepStrictEqual(estados(), [ESTADO.ANDANDO]);

  conexao.mudar({ status: 'completed', stage: 'completed', progress: {} });
  await relogio.passar();
  assert.deepStrictEqual(estados(), [ESTADO.ANDANDO, ESTADO.CONCLUIDO]);
  assert.strictEqual(relogio.esperando(), 0);
  assert.strictEqual(conexao.pedidos('/jobs/retry'), 0);
}

async function doisCliquesEmUsarAChaveSaoUmPedidoSo() {
  const conexao = conexaoDeMentira();
  conexao.mudar(ESPERANDO_O_PLANO);
  const { envio } = acompanharNaMentira(conexao);
  const respostas = await doisPedidosComOPrimeiroNoAr(conexao, '/jobs/usar-a-chave', () => envio.usarAChave());
  assert.deepStrictEqual(respostas, [{ ok: true }, { ok: true }]);
  assert.strictEqual(conexao.pedidos('/jobs/usar-a-chave'), 1);
  envio.largar();
}

async function usarAChaveSemChaveNaConexaoDizSemChaveESemLeitura() {
  const conexao = conexaoDeMentira({ chave: false });
  conexao.mudar(ESPERANDO_O_PLANO);
  const { envio, relogio } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.usarAChave(), { semChave: true });
  await vez();
  assert.deepStrictEqual(conexao.estado().waiting, { reason: 'plan_limit' });
  assert.strictEqual(conexao.estado().usingKey, undefined);
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.strictEqual(relogio.esperando(), 0);
}

async function usarAChaveNumEnvioQueTerminouEFalhaComOPedidoEACausa() {
  const conexao = conexaoDeMentira();
  const { envio } = acompanharNaMentira(conexao);
  assert.deepStrictEqual(await envio.usarAChave(), { falha: `POST /jobs/usar-a-chave ${JOB} · HTTP 409 · job_finished` });

  conexao.responderSempre('/jobs/usar-a-chave', SEM_RESPOSTA);
  assert.deepStrictEqual(await envio.usarAChave(), { falha: `POST /jobs/usar-a-chave ${JOB} · Failed to fetch` });
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.strictEqual(conexao.estado().usingKey, undefined);
}

async function largarComOUsarAChaveNoArNaoComecaALer() {
  const conexao = conexaoDeMentira();
  conexao.mudar(ESPERANDO_O_PLANO);
  const { envio, relogio, estados } = acompanharNaMentira(conexao);
  const pedido = largarComOPedidoNoAr(conexao, envio, '/jobs/usar-a-chave', () => envio.usarAChave());
  assert.deepStrictEqual(await pedido, { ok: true });
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.deepStrictEqual(estados(), []);
  assert.strictEqual(relogio.esperando(), 0);
}

async function quemLeSozinhoATelaOModuloSoPede() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = acompanharNaMentira(conexao, { jobId: JOB }, { lerSozinho: false });
  assert.deepStrictEqual(await envio.tentarDeNovo(), { ok: true });
  conexao.mudar(ESPERANDO_O_PLANO);
  assert.deepStrictEqual(await envio.usarAChave(), { ok: true });
  await vez();
  assert.deepStrictEqual([conexao.pedidos('/jobs/retry'), conexao.pedidos('/jobs/usar-a-chave'), conexao.pedidos('/jobs/get')], [1, 1, 0]);
  assert.deepStrictEqual(estados(), []);
  assert.strictEqual(relogio.esperando(), 0);
  assert.strictEqual(envio.situacao(), null);
}

module.exports = { JOB, vez, conexaoDeMentira, acompanharNaMentira };

async function quemRecebeOEstadoDeFora() {
  const conexao = conexaoDeMentira();
  const { envio, relogio, estados } = acompanharNaMentira(conexao, { jobId: JOB }, { lerSozinho: false });
  assert.deepStrictEqual(envio.lido(), { estado: null, desconhecido: false });
  envio.receber({ jobId: JOB, status: 'running', state: { stage: 'generate_audio', progress: { done: 1, total: 3 } } });
  assert.deepStrictEqual(envio.lido(), { estado: { status: 'running', stage: 'generate_audio', progress: { done: 1, total: 3 } }, desconhecido: false });
  envio.receber({ jobId: JOB, status: 'completed', state: { status: 'completed' } });
  envio.receber(undefined);
  assert.deepStrictEqual(envio.lido(), { estado: null, desconhecido: true });
  assert.deepStrictEqual(estados(), [ESTADO.ANDANDO, ESTADO.CONCLUIDO, ESTADO.DESCONHECIDO]);
  await envio.tentarDeNovo();
  await vez();
  assert.strictEqual(conexao.pedidos('/jobs/get'), 0);
  assert.strictEqual(relogio.esperando(), 0);
}

if (require.main === module) (async () => {
  await doisCliquesAntesDaRespostaSaoUmPedidoSo();
  await oEnvioJaNaFilaTambemEOk();
  await o409JobWipedViraApagadoESemLeitura();
  await aFalhaDizOPedidoEACausaESemLeitura();
  await acompanhaAteOFimEPara();
  await asFrasesApagadasNoMeioTerminamComoApagado();
  await oEnvioQueAConexaoNaoConheceEDesconhecidoEPara();
  await aLeituraSemRespostaNaoMudaNadaELeDeNovo();
  await largarIgnoraARespostaTardiaEPara();
  await largarComOPedidoNoArNaoComecaALer();
  await tirarOOuvinteParaDeAvisar();
  await tentarDeNovoDepoisDoFimAcompanhaOutraVez();
  await oSegundoAcompanhamentoComALeituraSemRespostaSegueLendo();
  await oPadraoLeACadaDoisSegundosPelaConversaDoPainel();
  await usarAChaveSegueOEnvioPelaChaveEAcompanhaAteOFim();
  await doisCliquesEmUsarAChaveSaoUmPedidoSo();
  await usarAChaveSemChaveNaConexaoDizSemChaveESemLeitura();
  await usarAChaveNumEnvioQueTerminouEFalhaComOPedidoEACausa();
  await largarComOUsarAChaveNoArNaoComecaALer();
  await quemLeSozinhoATelaOModuloSoPede();
  await quemRecebeOEstadoDeFora();
  console.log('test_envio_acompanhado: ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
