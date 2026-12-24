'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fichaDoRepositorio, hashesDasImagens, impressaoDaFicha } = require('./ficha.js');
const { sincronizar, oQueMudou, descreverMudanca, lerEstado, guardarEstado, principal } = require('./sincronizar.js');

const ficha = fichaDoRepositorio(path.resolve(__dirname, '..', '..'));
const IGUAL = { descricao: ficha.descricao, finalidadeUnica: ficha.finalidadeUnica, hostPermission: ficha.hostPermission, politica: ficha.politica, justificativas: ficha.justificativas };
const SINCRONIZADA = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false, sincronizado: impressaoDaFicha(ficha) };
const SEM_ENVIO = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false };

function painelDeMentira({ lido = IGUAL, envio = { enviado: true } } = {}) {
  const chamadas = [];
  return {
    chamadas,
    ler: async () => lido,
    preencher: async mudanca => chamadas.push(['preencher', mudanca.textos, mudanca.permissoes]),
    trocarImagens: async grupos => chamadas.push(['imagens', grupos]),
    salvar: async () => chamadas.push(['salvar']),
    enviarParaRevisao: async () => {
      chamadas.push(['enviar']);
      return envio;
    },
    guardarPrints: async pasta => {
      chamadas.push(['prints', pasta]);
      return [`${pasta}/listagem.png`];
    },
  };
}

async function rodar({ painel, estado = SEM_ENVIO, ensaio = false }) {
  const estados = [];
  const linhas = [];
  const resultado = await sincronizar({ ficha, painel, estado, guardarOEstado: novo => estados.push(novo), ensaio, pastaDasEvidencias: '/ev', registrar: linha => linhas.push(linha) });
  return { resultado, estados, linhas, chamadas: painel.chamadas };
}

async function painelIgualSoRegistraQueEstaSincronizada() {
  const { resultado, estados, chamadas } = await rodar({ painel: painelDeMentira() });
  assert.deepStrictEqual(resultado, { mudou: false, enviou: false });
  assert.deepStrictEqual(chamadas, [], 'nem preencher, nem salvar, nem enviar');
  assert.deepStrictEqual(estados, [SINCRONIZADA], 'o registro local passa a dizer que esta ficha já está no painel');
}

async function umTextoDiferenteSalvaEEnviaNessaOrdem() {
  const { resultado, estados, chamadas } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha', justificativas: { ...ficha.justificativas, tabs: 'velha' } } }) });
  assert.deepStrictEqual(chamadas, [['preencher', ['descricao'], ['tabs']], ['imagens', []], ['salvar'], ['enviar']]);
  assert.deepStrictEqual(resultado, { mudou: true, enviou: true, nomes: ['descrição', 'justificativa de tabs'] });
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true, false], 'o rascunho salvo fica pendente até o envio dar certo');
  assert.deepStrictEqual(estados[0].imagens, hashesDasImagens(ficha.imagens));
  assert.strictEqual(estados[0].sincronizado, undefined, 'rascunho sem envio ainda não é ficha sincronizada');
  assert.deepStrictEqual(estados[1], SINCRONIZADA);
}

async function soAImagemQueMudouVaiParaOPainel() {
  const estado = { imagens: { ...hashesDasImagens(ficha.imagens), promoPequena: ['0'.repeat(64)], capturas: [] }, pendenteDeEnvio: false };
  const { chamadas, resultado, estados } = await rodar({ painel: painelDeMentira(), estado });
  assert.deepStrictEqual(chamadas.map(chamada => chamada[0]), ['preencher', 'imagens', 'salvar', 'enviar']);
  assert.deepStrictEqual(chamadas[1][1], ['capturas', 'promoPequena']);
  assert.deepStrictEqual(resultado.nomes, ['capturas de tela', 'imagem promocional pequena']);
  const semRegistro = await rodar({ painel: painelDeMentira(), estado: { imagens: {}, pendenteDeEnvio: false } });
  assert.deepStrictEqual(chamadas.length, 4);
  assert.deepStrictEqual(estados[0].imagens, hashesDasImagens(ficha.imagens), 'o rascunho salvo já registra as imagens novas');
  assert.deepStrictEqual(semRegistro.chamadas[1][1], ['icone', 'capturas', 'promoPequena', 'promoGrande'], 'sem registro (primeira execução) todas as imagens vão');
}

async function oEnsaioPreencheTiraOPrintEParaAntesDeSalvar() {
  const { chamadas, estados, resultado } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, politica: 'https://velha.test/' } }), ensaio: true });
  assert.deepStrictEqual(chamadas, [['preencher', ['politica'], []], ['prints', '/ev']]);
  assert.deepStrictEqual(estados, [], 'o ensaio não mexe no estado');
  assert.strictEqual(resultado.ensaio, true);
  assert.strictEqual(resultado.enviou, false);
  const semMudanca = await rodar({ painel: painelDeMentira(), ensaio: true });
  assert.deepStrictEqual(semMudanca.chamadas, [], 'ensaio sem diferença também não faz nada');
  assert.deepStrictEqual(semMudanca.estados, [], 'nem o ensaio sem diferença mexe no registro');
}

async function envioPendenteSemMudancaSoEnvia() {
  const pendente = { ...SEM_ENVIO, pendenteDeEnvio: true };
  const { chamadas, estados, resultado } = await rodar({ painel: painelDeMentira(), estado: pendente });
  assert.deepStrictEqual(chamadas, [['enviar']], 'o rascunho já está salvo: só falta enviar');
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [false]);
  assert.deepStrictEqual(resultado, { mudou: false, enviou: true, nomes: [] });
  const ensaio = await rodar({ painel: painelDeMentira(), estado: pendente, ensaio: true });
  assert(!ensaio.chamadas.some(chamada => chamada[0] === 'enviar'), 'o ensaio nunca envia');
}

async function seOPainelRecusaOEnvioFicaPendente() {
  const recusa = { enviado: false, motivo: 'já há uma revisão' };
  const { estados, resultado, linhas } = await rodar({ painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha' }, envio: recusa }) });
  assert.strictEqual(resultado.enviou, false);
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true], 'o estado fica pendente até alguém rodar o comando de novo');
  assert.match(linhas.join('\n'), /já há uma revisão.*nada é tentado de novo sozinho/);
  const aindaPendente = await rodar({ painel: painelDeMentira({ envio: recusa }), estado: { ...SEM_ENVIO, pendenteDeEnvio: true } });
  assert.deepStrictEqual(aindaPendente.estados, [], 'recusado de novo: nada a registrar');
}

async function rodarOComando({ estado, argv = [], painel = painelDeMentira(), aoAbrir = () => {} }) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ficha-comando-'));
  const env = { PM_LOJA_PERFIL: path.join(pasta, 'perfil'), PM_LOJA_EDITOR: 'ed1' };
  const arquivo = path.join(pasta, 'ficha-estado.json');
  const linhas = [];
  let entradas = 0;
  const comOPainel = async (configuracao, agir) => {
    entradas += 1;
    aoAbrir();
    return agir(painel);
  };
  try {
    if (estado) guardarEstado(arquivo, estado);
    const erro = await principal(argv, env, linha => linhas.push(linha), comOPainel).then(() => null, falha => falha);
    return { entradas, erro, linhas, estado: lerEstado(arquivo), chamadas: painel.chamadas };
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

async function fichaQueNaoMudouNaoAbreONavegador() {
  for (const argv of [[], ['--ensaio']]) {
    const { entradas, erro, linhas } = await rodarOComando({ estado: SINCRONIZADA, argv });
    assert.strictEqual(erro, null);
    assert.strictEqual(entradas, 0, `sem mudança nos arquivos da ficha o painel não é aberto (${argv.join(' ') || 'sem opção'})`);
    assert.match(linhas.join('\n'), /não mudou desde a última sincronização.*não abri o painel/);
  }
}

async function fichaQueMudouEntraUmaVezSo() {
  const velha = { ...SINCRONIZADA, sincronizado: 'a impressão de antes' };
  const mudou = await rodarOComando({ estado: velha, painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha' } }) });
  assert.strictEqual(mudou.entradas, 1);
  assert.deepStrictEqual(mudou.estado, SINCRONIZADA, 'depois do envio, o próximo comando já não entra');
  const semRegistro = await rodarOComando({});
  assert.strictEqual(semRegistro.entradas, 1, 'sem registro local não dá para saber: entra uma vez');
}

async function rascunhoPendenteEntraMesmoComAFichaIgual() {
  const { entradas, chamadas } = await rodarOComando({ estado: { ...SINCRONIZADA, pendenteDeEnvio: true } });
  assert.strictEqual(entradas, 1);
  assert.deepStrictEqual(chamadas, [['enviar']]);
}

async function envioRecusadoOuFalhaNaoTentamDeNovo() {
  const recusado = await rodarOComando({ painel: painelDeMentira({ envio: { enviado: false, motivo: 'já há uma revisão' } }) });
  assert.strictEqual(recusado.entradas, 1);
  assert.strictEqual(recusado.chamadas.filter(chamada => chamada[0] === 'enviar').length, 1, 'uma tentativa de envio só');
  assert.strictEqual(recusado.estado.sincronizado, null, 'o que não foi enviado não conta como sincronizado');
  const semLogin = await rodarOComando({ aoAbrir: () => { throw new Error('não está logado'); } });
  assert.strictEqual(semLogin.entradas, 1, 'sem login, para na primeira entrada');
  assert.match(semLogin.erro.message, /não está logado/);
  assert.strictEqual(semLogin.estado.sincronizado, null);
}

function descricoes() {
  const mudanca = oQueMudou({ ficha, lido: { ...IGUAL, finalidadeUnica: 'x' }, estado: SEM_ENVIO });
  assert.deepStrictEqual(mudanca, { textos: ['finalidadeUnica'], permissoes: [], imagens: [], haMudanca: true });
  assert.deepStrictEqual(descreverMudanca(mudanca), ['finalidade única']);
  assert.strictEqual(oQueMudou({ ficha, lido: IGUAL, estado: SEM_ENVIO }).haMudanca, false);
}

(async () => {
  await painelIgualSoRegistraQueEstaSincronizada();
  await umTextoDiferenteSalvaEEnviaNessaOrdem();
  await soAImagemQueMudouVaiParaOPainel();
  await oEnsaioPreencheTiraOPrintEParaAntesDeSalvar();
  await envioPendenteSemMudancaSoEnvia();
  await seOPainelRecusaOEnvioFicaPendente();
  await fichaQueNaoMudouNaoAbreONavegador();
  await fichaQueMudouEntraUmaVezSo();
  await rascunhoPendenteEntraMesmoComAFichaIgual();
  await envioRecusadoOuFalhaNaoTentamDeNovo();
  descricoes();
  console.log('ok test_sincronizar');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
