'use strict';

globalThis.PerpetualMiner = globalThis.PerpetualMiner || {};
require('../lib/idioma.js');
require('../lib/pedido-ao-anki.js');
require('../lib/envio-gravado.js');
require('../painel/painel-envio-estado.js');
require('../painel/painel-remessa-espera.js');
require('../painel/painel-remessa.js');
const { ConversaComOAnki, Remessa, EnvioGravado, DesfechoDoEnvio } = globalThis.PerpetualMiner;

const copia = valor => (valor === undefined ? valor : JSON.parse(JSON.stringify(valor)));
const adiante = async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };
const json = (status, corpo) => ({ status, texto: JSON.stringify(corpo) });

const FRASES = new Map([[1, { id: 1, texto: 'hello' }], [2, { id: 2, texto: 'привет' }], [3, { id: 3, texto: 'world' }]]);
const PRESET = { deckName: 'Baralho', imageSource: 'openverse', voz: 'alloy', nivel: 'B1' };
const AJUSTES = { en: { ...PRESET, deckName: 'EN' }, ru: { ...PRESET, deckName: 'RU' } };
const frases = (...ids) => ids.map(id => FRASES.get(id));

function conexaoDoAnki() {
  const envios = new Map();
  const pedidos = [];
  const corpos = [];
  const respostas = new Map();

  const listaDeEnvios = () => ({ jobs: [...envios].map(([jobId, estado]) => ({ jobId, status: estado.status, state: { jobId, ...estado } })) });

  function criar({ jobId }) {
    if (!envios.has(jobId)) envios.set(jobId, { status: 'queued', stage: 'queued', progress: {}, lastError: null });
    return json(201, { jobId, status: envios.get(jobId).status });
  }

  function tentarDeNovo({ jobId }) {
    const estado = envios.get(jobId);
    if (!estado) return json(404, { error: 'job_not_found' });
    if (DesfechoDoEnvio.FINS.includes(estado.status)) envios.set(jobId, { status: 'queued', stage: 'queued', progress: {}, lastError: null });
    return json(200, { jobId, status: envios.get(jobId).status });
  }

  const seguirPelaChave = marca => ({ jobId }) => {
    const { waiting, ...resto } = envios.get(jobId) || {};
    envios.set(jobId, { ...resto, [marca]: true });
    return json(200, { jobId, status: resto.status });
  };

  const ROTAS = {
    '/jobs': criar,
    '/jobs/list': () => json(200, listaDeEnvios()),
    '/jobs/retry': tentarDeNovo,
    '/jobs/usar-a-chave': seguirPelaChave('usingKey'),
    '/jobs/gerar-imagens': seguirPelaChave('payingImages'),
  };

  async function transporte(pedido) {
    pedidos.push(pedido.caminho);
    corpos.push({ caminho: pedido.caminho, corpo: copia(pedido.corpo) });
    if (respostas.has(pedido.caminho)) return respostas.get(pedido.caminho)(pedido.corpo);
    const rota = ROTAS[pedido.caminho];
    return rota ? rota(pedido.corpo) : json(404, { error: 'not_found' });
  }

  return {
    conversa: ConversaComOAnki.criar({ transporte, sinalDoPrazo: () => undefined }),
    pedidos: caminho => pedidos.filter(c => c === caminho).length,
    todosOsPedidos: () => [...pedidos],
    corposDe: caminho => corpos.filter(c => c.caminho === caminho).map(c => c.corpo),
    envios: () => [...envios.keys()],
    mudar: (jobId, mudanca) => envios.set(jobId, { ...envios.get(jobId), ...mudanca }),
    esquecer: jobId => envios.delete(jobId),
    responderSempre: (caminho, resposta) => respostas.set(caminho, resposta),
    voltar: caminho => respostas.delete(caminho),
    limparOsPedidos: () => { pedidos.length = 0; corpos.length = 0; },
  };
}

function armazenamentoDeMemoria(inicial) {
  const guardado = { pm_envio: copia(inicial) };
  const gravacoes = [];
  return {
    get: async pedido => ({ [Object.keys(pedido)[0]]: guardado.pm_envio === undefined ? Object.values(pedido)[0] : copia(guardado.pm_envio) }),
    set: async valores => { guardado.pm_envio = copia(valores.pm_envio); gravacoes.push(copia(valores.pm_envio)); },
    remove: async () => { guardado.pm_envio = undefined; gravacoes.push(undefined); },
    guardado: () => copia(guardado.pm_envio),
    gravacoes,
  };
}

function relogioFalso() {
  let agora = 1000;
  const tarefas = [];
  const cancelar = tarefa => () => { tarefa.cancelada = true; };
  return {
    agora: () => agora,
    repetir(f, ms) {
      const tarefa = { f, ms, em: agora + ms, repete: true, cancelada: false };
      tarefas.push(tarefa);
      return cancelar(tarefa);
    },
    depois(f, ms) {
      const tarefa = { f, ms, em: agora + ms, repete: false, cancelada: false };
      tarefas.push(tarefa);
      return cancelar(tarefa);
    },
    async passar(ms) {
      const fim = agora + ms;
      for (;;) {
        const vencida = tarefas.filter(t => !t.cancelada && t.em <= fim).sort((a, b) => a.em - b.em)[0];
        if (!vencida) break;
        agora = vencida.em;
        if (vencida.repete) vencida.em += vencida.ms;
        else vencida.cancelada = true;
        vencida.f();
        await adiante();
      }
      agora = fim;
    },
    repeticoes: () => tarefas.filter(t => t.repete && !t.cancelada).map(t => t.ms),
  };
}

function conexaoDoPainel({ desligada = false, jaConectou = true } = {}) {
  const estado = { desligada, jaConectou, conferidas: 0, pedidosDoAnki: [], acharaDesligada: null };
  const porta = {
    desligada: () => estado.desligada,
    jaConectou: () => estado.jaConectou,
    conferir: async () => { estado.conferidas += 1; return estado.acharaDesligada ?? estado.desligada; },
    pedirOAnki: ids => { estado.pedidosDoAnki.push(ids); },
  };
  return { estado, porta };
}

function abridorDeMemoria() {
  const pendentes = [];
  const chamadas = [];
  return {
    DESFECHO: { ABERTO: 'aberto', RESPONDEU: 'respondeu', NAO_ABRIU: 'nao_abriu', SEM_RESPOSTA: 'sem_resposta' },
    abrirEEsperar: () => { chamadas.push(1); return new Promise((resolve, reject) => pendentes.push({ resolve, reject })); },
    falaDoDesfecho: resposta => resposta.fala || null,
    causaDoAbridor: resposta => `causa ${resposta.motivo}`,
    responder: resposta => pendentes.shift().resolve(resposta),
    estourar: erro => pendentes.shift().reject(erro),
    chamadas: () => chamadas.length,
  };
}

function ajustesDeMemoria(ajustes) {
  return {
    ler: async () => { if (ajustes instanceof Error) throw ajustes; return ajustes; },
    vozENivel: preset => ({ voz: preset.voz, nivel: preset.nivel }),
  };
}

async function montar({ ajustes = AJUSTES, guardado, conta = '', conexaoLigada = true, jaConectou = true, retomar = true } = {}) {
  let ids = 0;
  const anki = conexaoDoAnki();
  const armazenamento = armazenamentoDeMemoria(guardado);
  const relogio = relogioFalso();
  const painel = conexaoDoPainel({ desligada: !conexaoLigada, jaConectou });
  const doPainel = {
    frasesPorId: lista => lista.map(id => FRASES.get(id)),
    linha: frase => `linha ${frase.id}`,
    conta: () => conta,
    atualizarOTeto: () => { mundo.tetoAtualizado += 1; },
  };
  const abridor = abridorDeMemoria();
  const remessa = Remessa.criar({
    abridor, conversa: anki.conversa, armazenamento, relogio, ajustes: ajustesDeMemoria(ajustes), conexao: painel.porta, doPainel, novoId: () => `u${++ids}`,
  });
  const mudancas = [];
  remessa.aoMudar((foto, mudanca) => {
    mudancas.push([mudanca, foto.envios.map(item => `${item.envio.id}:${item.situacao.estado}`).join(',')]);
    if (mudanca === Remessa.MUDANCA.ABRIR && !foto.progressoAberto) remessa.progressoAbriu();
  });
  const mundo = { abridor, anki, armazenamento, relogio, painel: painel.estado, remessa, mudancas, tetoAtualizado: 0, doPainel };
  if (retomar) {
    await remessa.retomar();
    await adiante();
  }
  return mundo;
}

const situacoes = mundo => mundo.remessa.foto().envios.map(item => [item.envio.id, item.situacao.estado]);
const gravadoDe = mundo => mundo.armazenamento.guardado();
const idsGravados = mundo => (gravadoDe(mundo)?.envios || []).map(e => [e.id, e.jobId]);

module.exports = { montar, adiante, frases, situacoes, gravadoDe, idsGravados, json, Remessa, EnvioGravado, AJUSTES };
