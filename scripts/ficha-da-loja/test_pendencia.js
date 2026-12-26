'use strict';

const assert = require('assert');
const { SITUACOES } = require('./painel.js');
const { IGUAL, SINCRONIZADA, RASCUNHO, SALVO, SEM_ENVIO, painelDeMentira, rodar, rodarOComando } = require('./apoio-do-comando.js');

async function comandosSeguidos({ painel, estado, vezes, argv = [] }) {
  const rodadas = [];
  let atual = estado;
  for (let vez = 0; vez < vezes; vez += 1) {
    const rodada = await rodarOComando({ estado: atual, painel, argv });
    rodadas.push({ ...rodada, chamadas: painel.chamadas.splice(0).map(chamada => chamada[0]) });
    atual = rodada.estado;
  }
  return rodadas;
}

async function envioPendenteSemMudancaSoEnvia() {
  const pendente = { ...SEM_ENVIO, pendenteDeEnvio: true };
  const { chamadas, estados, resultado } = await rodar({ painel: painelDeMentira({ situacao: SITUACOES.rascunho }), estado: pendente });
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
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true, true], 'o estado fica pendente até alguém rodar o comando de novo');
  assert.match(linhas.join('\n'), /já há uma revisão.*nada é tentado de novo sozinho/);
  assert.match(linhas.join('\n'), /--encerrar-pendencia/);
  const aindaPendente = await rodar({ painel: painelDeMentira({ envio: recusa, situacao: SITUACOES.rascunho }), estado: { ...SEM_ENVIO, pendenteDeEnvio: true } });
  assert.deepStrictEqual(aindaPendente.estados, [], 'recusado de novo: nada a registrar');
}

async function rascunhoPendenteEntraMesmoComAFichaIgual() {
  const { entradas, chamadas } = await rodarOComando({ estado: { ...SINCRONIZADA, pendenteDeEnvio: true }, painel: painelDeMentira({ situacao: SITUACOES.rascunho }) });
  assert.strictEqual(entradas, 1);
  assert.deepStrictEqual(chamadas, [['enviar']]);
}

async function rascunhoSalvoSemConfirmacaoEEnviadoNaProximaVez() {
  let lido = { ...IGUAL, finalidadeUnica: 'velha' };
  let confirma = false;
  const painel = painelDeMentira({ situacao: SITUACOES.rascunho });
  painel.ler = async () => lido;
  painel.salvar = async () => {
    painel.chamadas.push(['salvar']);
    lido = IGUAL;
    if (!confirma) throw new Error('o painel não confirmou que salvou o rascunho');
  };
  const [primeira, segunda, terceira] = await comandosSeguidos({ painel, estado: { ...SINCRONIZADA, sincronizado: 'velha' }, vezes: 3 });
  assert.match(primeira.erro.message, /não confirmou/);
  assert.strictEqual(primeira.estado.pendenteDeEnvio, true, 'a pendência já está gravada quando o painel falha');
  assert.deepStrictEqual(segunda.chamadas, ['enviar'], 'o rascunho que já estava no painel é enviado');
  assert.deepStrictEqual(segunda.estado, SINCRONIZADA);
  assert.strictEqual(terceira.entradas, 0);

  confirma = false;
  lido = { ...IGUAL, finalidadeUnica: 'velha' };
  const imagensVelhas = { ...SINCRONIZADA.imagens, icone: ['0'.repeat(64)] };
  const [semImagem] = await comandosSeguidos({ painel, estado: { ...SINCRONIZADA, imagens: imagensVelhas, sincronizado: 'velha' }, vezes: 1 });
  assert.deepStrictEqual(semImagem.estado.imagens, imagensVelhas, 'imagem sem confirmação não conta como enviada');
}

async function rascunhoIgualQueNinguemEnviouNaoViraSincronizado() {
  for (const situacao of [SITUACOES.rascunho, null]) {
    const { resultado, estados, linhas, chamadas } = await rodar({ painel: painelDeMentira({ situacao }) });
    assert.deepStrictEqual(chamadas, [], 'não envia um rascunho que o comando não salvou');
    assert.deepStrictEqual(resultado, { mudou: false, enviou: false });
    assert.deepStrictEqual(estados, [{ ...SEM_ENVIO, rascunho: RASCUNHO }], 'guarda o que achou, sem contar como sincronizada');
    assert.doesNotMatch(linhas.join('\n'), /já é a do repositório/);
    assert.match(linhas.join('\n'), /--encerrar-pendencia/);
  }
  const emRevisao = await rodar({ painel: painelDeMentira({ situacao: SITUACOES.emRevisao }) });
  assert.deepStrictEqual(emRevisao.estados, [SINCRONIZADA]);
}

async function envioAceitoSemConfirmacaoSeResolvePeloStatus() {
  for (const situacao of [SITUACOES.emRevisao, SITUACOES.publicada]) {
    let agora = SITUACOES.publicada;
    let lido = { ...IGUAL, descricao: 'velha' };
    const painel = painelDeMentira();
    painel.ler = async () => lido;
    painel.lerSituacao = async () => agora;
    painel.enviarParaRevisao = async () => {
      painel.chamadas.push(['enviar']);
      lido = IGUAL;
      agora = situacao;
      throw new Error('o painel não mostrou a ficha em revisão');
    };
    const [primeira, segunda, terceira] = await comandosSeguidos({ painel, estado: { ...SINCRONIZADA, sincronizado: 'velha' }, vezes: 3 });
    assert.match(primeira.erro.message, /não mostrou a ficha em revisão/);
    assert.strictEqual(primeira.estado.pendenteDeEnvio, true);
    assert.deepStrictEqual(segunda.chamadas, [], 'o status do painel resolve, sem outro envio');
    assert.deepStrictEqual(segunda.estado, SINCRONIZADA);
    assert.strictEqual(terceira.entradas, 0, 'a pendência resolvida não abre mais o navegador');
  }
}

async function aRevisaoQueJaExistiaNaoContaComoEnvioDoRascunho() {
  let lido = { ...IGUAL, descricao: 'velha' };
  let agora = SITUACOES.emRevisao;
  let envio = { enviado: false, motivo: 'já há uma revisão' };
  const painel = painelDeMentira();
  painel.ler = async () => lido;
  painel.lerSituacao = async () => agora;
  painel.salvar = async () => { lido = IGUAL; };
  painel.enviarParaRevisao = async () => envio;
  const [, segunda] = await comandosSeguidos({ painel, estado: { ...SINCRONIZADA, sincronizado: 'velha' }, vezes: 2 });
  assert.strictEqual(segunda.estado.pendenteDeEnvio, true, 'a revisão era de antes do rascunho');
  assert.match(segunda.linhas.join('\n'), /--encerrar-pendencia/);
  agora = SITUACOES.rascunho;
  envio = { enviado: true };
  const [terceira] = await comandosSeguidos({ painel, estado: segunda.estado, vezes: 1 });
  assert.deepStrictEqual(terceira.estado, SINCRONIZADA, 'acabada a revisão, o rascunho é enviado');

  agora = null;
  envio = { enviado: false, motivo: 'sem botão' };
  lido = { ...IGUAL, descricao: 'velha' };
  const [semStatus] = await comandosSeguidos({ painel, estado: { ...SINCRONIZADA, sincronizado: 'velha' }, vezes: 1 });
  assert.strictEqual(semStatus.estado.rascunho.revisaoAnterior, true, 'sem ler o status não dá para dizer que não havia revisão');
}

async function aPessoaEncerraAPendenciaSemAbrirOPainel() {
  const encerrada = await rodarOComando({ estado: SALVO, argv: ['--encerrar-pendencia'] });
  assert.strictEqual(encerrada.erro, null);
  assert.strictEqual(encerrada.entradas, 0);
  assert.deepStrictEqual(encerrada.estado, SINCRONIZADA);
  const deOutraFicha = await rodarOComando({ estado: { ...SALVO, rascunho: { ...RASCUNHO, impressao: 'a ficha que foi salva' } }, argv: ['--encerrar-pendencia'] });
  assert.strictEqual(deOutraFicha.estado.sincronizado, 'a ficha que foi salva', 'encerra a ficha que estava no painel, e não a que mudou depois');
  const semNada = await rodarOComando({ estado: SINCRONIZADA, argv: ['--encerrar-pendencia'] });
  assert.match(semNada.erro.message, /não há pendência/);
  assert.deepStrictEqual(semNada.estado, SINCRONIZADA);
}

(async () => {
  await envioPendenteSemMudancaSoEnvia();
  await seOPainelRecusaOEnvioFicaPendente();
  await rascunhoPendenteEntraMesmoComAFichaIgual();
  await rascunhoSalvoSemConfirmacaoEEnviadoNaProximaVez();
  await rascunhoIgualQueNinguemEnviouNaoViraSincronizado();
  await envioAceitoSemConfirmacaoSeResolvePeloStatus();
  await aRevisaoQueJaExistiaNaoContaComoEnvioDoRascunho();
  await aPessoaEncerraAPendenciaSemAbrirOPainel();
  console.log('ok test_pendencia');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
