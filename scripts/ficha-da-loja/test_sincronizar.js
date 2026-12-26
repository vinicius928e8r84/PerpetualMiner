'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { hashesDasImagens } = require('./ficha.js');
const { oQueMudou, descreverMudanca, lerEstado, guardarEstado, configuracaoDoAmbiente } = require('./sincronizar.js');
const { ficha, RAIZ, IGUAL, SINCRONIZADA, SALVO, SEM_ENVIO, painelDeMentira, rodar, rodarOComando } = require('./apoio-do-comando.js');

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
  assert.deepStrictEqual(estados.map(estado => estado.pendenteDeEnvio), [true, true, false], 'o rascunho salvo fica pendente até o envio dar certo');
  assert.deepStrictEqual(estados[1].imagens, hashesDasImagens(ficha.imagens));
  assert.strictEqual(estados[0].sincronizado, undefined, 'rascunho sem envio ainda não é ficha sincronizada');
  assert.deepStrictEqual(estados[2], SINCRONIZADA);
}

async function soAImagemQueMudouVaiParaOPainel() {
  const estado = { imagens: { ...hashesDasImagens(ficha.imagens), promoPequena: ['0'.repeat(64)], capturas: [] }, pendenteDeEnvio: false };
  const { chamadas, resultado, estados } = await rodar({ painel: painelDeMentira(), estado });
  assert.deepStrictEqual(chamadas.map(chamada => chamada[0]), ['preencher', 'imagens', 'salvar', 'enviar']);
  assert.deepStrictEqual(chamadas[1][1], ['capturas', 'promoPequena']);
  assert.deepStrictEqual(resultado.nomes, ['capturas de tela', 'imagem promocional pequena']);
  const semRegistro = await rodar({ painel: painelDeMentira(), estado: { imagens: {}, pendenteDeEnvio: false } });
  assert.deepStrictEqual(chamadas.length, 4);
  assert.deepStrictEqual(estados[0].imagens, estado.imagens, 'antes da confirmação o registro ainda é o das imagens antigas');
  assert.deepStrictEqual(estados[1].imagens, hashesDasImagens(ficha.imagens), 'o rascunho confirmado já registra as imagens novas');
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

async function opcaoErradaParaAntesDeTudo() {
  const casos = [['--ensiao'], ['--help'], ['--dry-run'], ['ensaio'], ['--ensaio', '--entrar'], ['--ensaio', '--ensiao']];
  for (const argv of casos) {
    let conferiu = false;
    const { entradas, erro, registro } = await rodarOComando({ argv, conferirAOrigem: () => { conferiu = true; }, painel: painelDeMentira({ lido: { ...IGUAL, descricao: 'velha' } }) });
    assert.match(erro?.message ?? '', /--ensaio.*--encerrar-pendencia/s, `${argv.join(' ')} diz as opções que existem`);
    assert.strictEqual(entradas, 0, argv.join(' '));
    assert.strictEqual(conferiu, false);
    assert.strictEqual(registro, null);
  }
}

async function fichaForaDaMainNaoAbreOPainel() {
  const conferirAOrigem = () => { throw new Error('a ficha deste clone não é a de origin/main'); };
  for (const argv of [[], ['--ensaio'], ['--semear-imagens']]) {
    const { entradas, erro, registro } = await rodarOComando({ argv, conferirAOrigem });
    assert.match(erro?.message ?? '', /não é a de origin\/main/);
    assert.strictEqual(entradas, 0);
    assert.strictEqual(registro, null);
  }
}

async function registroIlegivelParaOComando() {
  for (const textoDoRegistro of ['{"imagens":', '', 'null', '[]', '{"imagens":[]}']) {
    const { entradas, erro, registro } = await rodarOComando({ textoDoRegistro });
    assert.match(erro?.message ?? '', /não consegui ler o registro/, JSON.stringify(textoDoRegistro));
    assert.strictEqual(entradas, 0);
    assert.strictEqual(registro, textoDoRegistro, 'o arquivo fica como estava');
  }
}

function oRegistroETrocadoInteiroESoDoDono() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ficha-registro-'));
  const arquivo = path.join(pasta, 'novo', 'estado.json');
  const gravar = fs.writeFileSync;
  try {
    guardarEstado(arquivo, SINCRONIZADA);
    assert.strictEqual(fs.statSync(arquivo).mode & 0o777, 0o600);
    assert.strictEqual(fs.statSync(path.dirname(arquivo)).mode & 0o777, 0o700);
    fs.writeFileSync = (destino, conteudo, opcoes) => {
      gravar(destino, conteudo.slice(0, 5), opcoes);
      throw new Error('disco cheio');
    };
    assert.throws(() => guardarEstado(arquivo, SALVO), /disco cheio/);
    fs.writeFileSync = gravar;
    assert.deepStrictEqual(lerEstado(arquivo), SINCRONIZADA, 'a gravação que falha não corta o registro');
    assert.deepStrictEqual(fs.readdirSync(path.dirname(arquivo)), ['estado.json']);
  } finally {
    fs.writeFileSync = gravar;
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

function osCaminhosFicamForaDoRepositorio() {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-ficha-caminho-'));
  const atalho = path.join(pasta, 'atalho');
  try {
    fs.symlinkSync(RAIZ, atalho);
    const bom = { PM_LOJA_PERFIL: path.join(pasta, 'perfil'), PM_LOJA_EDITOR: 'e' };
    assert.strictEqual(configuracaoDoAmbiente(bom).perfil, bom.PM_LOJA_PERFIL);
    assert.strictEqual(configuracaoDoAmbiente({ ...bom, PM_LOJA_PERFIL: `${RAIZ}-perfil` }).perfil, `${RAIZ}-perfil`, 'uma pasta vizinha serve');
    for (const nome of ['PM_LOJA_PERFIL', 'PM_LOJA_ESTADO', 'PM_LOJA_EVIDENCIAS']) {
      for (const ruim of ['~/loja-perfil', 'loja-perfil', '../loja-perfil']) assert.throws(() => configuracaoDoAmbiente({ ...bom, [nome]: ruim }), new RegExp(`${nome}.*por extenso`), `${nome}=${ruim}`);
      for (const ruim of [RAIZ, path.join(RAIZ, 'perfil'), path.join(atalho, 'a', 'perfil')]) assert.throws(() => configuracaoDoAmbiente({ ...bom, [nome]: ruim }), new RegExp(`${nome}.*dentro do repositório`), `${nome}=${ruim}`);
    }
  } finally {
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

async function aSaidaNaoMostraEmail() {
  const comEmail = 'conta fulano.tal@exemplo.test aberta';
  const inspecao = await rodarOComando({ argv: ['--inspecionar'], painel: painelDeMentira({ inspecionar: async () => ({ listagem: [{ rotulo: comEmail }] }) }) });
  assert.match(inspecao.linhas.join('\n'), /conta \[e-mail\] aberta/);
  assert.doesNotMatch(inspecao.linhas.join('\n'), /fulano|exemplo\.test/);
  const falha = await rodarOComando({ aoAbrir: () => { throw new Error(comEmail); } });
  assert.strictEqual(falha.erro.message, 'conta [e-mail] aberta');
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
  await fichaQueNaoMudouNaoAbreONavegador();
  await fichaQueMudouEntraUmaVezSo();
  await envioRecusadoOuFalhaNaoTentamDeNovo();
  await opcaoErradaParaAntesDeTudo();
  await fichaForaDaMainNaoAbreOPainel();
  await registroIlegivelParaOComando();
  await aSaidaNaoMostraEmail();
  oRegistroETrocadoInteiroESoDoDono();
  osCaminhosFicamForaDoRepositorio();
  descricoes();
  console.log('ok test_sincronizar');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
