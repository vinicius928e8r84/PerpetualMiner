'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { fichaDoRepositorio, hashesDasImagens, impressaoDaFicha } = require('./ficha.js');
const { abrirPainel, lancarComOPerfil, PerfilSemLogin, SITUACOES } = require('./painel.js');
const { sincronizar, jaSincronizada, lerEstado, guardarEstado, principal } = require('./sincronizar.js');
const { iniciar, textosDaFicha } = require('./painel-falso.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const ESPERA = 4000;

let contextoDosTestes;
const comOPerfilDeTeste = async agir => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-painel-'));
  const contexto = await lancarComOPerfil({ perfil: path.join(pasta, 'perfil') });
  try {
    return await agir({ contexto, pasta });
  } finally {
    await contexto.close();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
};

async function comOPainelFalso({ loja }, agir) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-painel-'));
  const falso = await iniciar(loja);
  try {
    const abrir = async () => {
      const painel = await abrirPainel({ contexto: contextoDosTestes, editor: 'ed1', id: 'abc', endereco: falso.endereco, espera: ESPERA });
      return painel;
    };
    return await agir({ falso, pasta, abrir });
  } finally {
    await falso.fechar();
    fs.rmSync(pasta, { recursive: true, force: true });
  }
}

const hashDo = arquivo => crypto.createHash('sha256').update(fs.readFileSync(arquivo)).digest('hex');
const novoEstado = pasta => path.join(pasta, 'estado.json');
const registros = () => {
  const linhas = [];
  return { registrar: linha => linhas.push(linha), linhas };
};

async function oPerfilPersistenteGuardaOQueOPainelGuarda(ficha) {
  await comOPerfilDeTeste(async ({ contexto, pasta }) => {
    const pagina = await contexto.newPage();
    await pagina.goto('about:blank');
    assert(fs.existsSync(path.join(pasta, 'perfil')) && fs.readdirSync(path.join(pasta, 'perfil')).length > 0, 'o navegador usa a pasta do perfil, e não um perfil descartável');
  });
}

async function lePeloRotuloDeCadaAba(ficha) {
  const lido = await comOPainelFalso({ loja: { texto: textosDaFicha(ficha) } }, async ({ abrir }) => (await abrir()).ler(ficha));
  assert.strictEqual(lido.descricao, ficha.descricao);
  assert.strictEqual(lido.politica, ficha.politica);
  assert.strictEqual(lido.hostPermission, ficha.hostPermission);
  assert.deepStrictEqual(lido.justificativas, ficha.justificativas);
}

async function oPainelIgualAoRepositorioNaoSalvaNemEnvia(ficha) {
  const { linhas, registrar } = registros();
  const guardados = [];
  const resultado = await comOPainelFalso({ loja: { texto: textosDaFicha(ficha) } }, async ({ abrir, falso, pasta }) => {
    const estado = { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false };
    const feito = await sincronizar({ ficha, painel: await abrir(), estado, guardarOEstado: novo => guardados.push(novo), ensaio: false, pastaDasEvidencias: path.join(pasta, 'ev'), registrar });
    assert.deepStrictEqual(falso.estado.salvos, [], 'nenhum rascunho salvo');
    assert.strictEqual(falso.estado.envios, 0, 'nada enviado para revisão');
    return feito;
  });
  assert.deepStrictEqual(resultado, { mudou: false, enviou: false });
  assert.strictEqual(guardados.length, 1);
  assert(jaSincronizada(ficha, guardados[0]), 'o painel igual fica registrado como sincronizado');
  assert.match(linhas.join('\n'), /já é a do repositório/);
}

async function oQueDifereEPreenchidoSalvoEEnviadoUmaVez(ficha) {
  const { linhas, registrar } = registros();
  const antigo = { ...textosDaFicha(ficha), descricao: 'texto velho', 'j-tabs': 'justificativa velha' };
  await comOPainelFalso({ loja: { texto: antigo } }, async ({ abrir, falso, pasta }) => {
    const arquivoDoEstado = novoEstado(pasta);
    const estado = lerEstado(arquivoDoEstado);
    const feito = await sincronizar({ ficha, painel: await abrir(), estado, guardarOEstado: novo => guardarEstado(arquivoDoEstado, novo), ensaio: false, pastaDasEvidencias: path.join(pasta, 'ev'), registrar });
    assert.strictEqual(feito.enviou, true);
    assert.deepStrictEqual(feito.nomes.slice(0, 2), ['descrição', 'justificativa de tabs']);
    assert.strictEqual(falso.estado.salvos.length, 1, 'um rascunho salvo');
    const [salvo] = falso.estado.salvos;
    assert.strictEqual(salvo.textos.descricao, ficha.descricao, 'a descrição do repositório foi para o painel');
    assert.strictEqual(salvo.textos['j-tabs'], ficha.justificativas.tabs);
    assert.strictEqual(salvo.textos.politica, ficha.politica, 'o que já era igual segue igual');
    assert.deepStrictEqual(salvo.imagens.capturas, ficha.imagens.capturas.map(imagem => imagem.nome), 'as capturas antigas saem e as cinco do repositório entram, na ordem');
    assert.deepStrictEqual(salvo.imagens.icone, [ficha.imagens.icone[0].nome]);
    assert.deepStrictEqual(salvo.imagens.promoGrande, [ficha.imagens.promoGrande[0].nome]);
    assert.strictEqual(falso.estado.envios, 1, 'enviado para revisão uma vez');
    assert.deepStrictEqual(lerEstado(arquivoDoEstado), { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false, sincronizado: impressaoDaFicha(ficha), rascunho: null }, 'o estado guarda o que foi enviado e que não há envio pendente');
    assert.strictEqual(falso.estado.pedidos.filter(pedido => pedido === 'POST /salvar').length, 1);

    const segunda = await sincronizar({ ficha, painel: await abrir(), estado: lerEstado(arquivoDoEstado), guardarOEstado: () => {}, ensaio: false, pastaDasEvidencias: path.join(pasta, 'ev'), registrar });
    assert.deepStrictEqual(segunda, { mudou: false, enviou: false }, 'outra entrada não acharia o que fazer');
    assert.strictEqual(falso.estado.salvos.length, 1);
    assert.strictEqual(falso.estado.envios, 1);
  });
  assert.match(linhas.join('\n'), /difere do repositório em: descrição, justificativa de tabs/);
  assert.match(linhas.join('\n'), /enviado para revisão/);
}

async function oEnsaioParaAntesDeSalvarEGuardaOPrint(ficha) {
  const { linhas, registrar } = registros();
  const antigo = { ...textosDaFicha(ficha), politica: 'https://velha.test/' };
  await comOPainelFalso({ loja: { texto: antigo } }, async ({ abrir, falso, pasta }) => {
    const evidencias = path.join(pasta, 'ev');
    const feito = await sincronizar({ ficha, painel: await abrir(), estado: { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false }, guardarOEstado: () => assert.fail('o ensaio não grava estado'), ensaio: true, pastaDasEvidencias: evidencias, registrar });
    assert.strictEqual(feito.ensaio, true);
    assert.deepStrictEqual(feito.nomes, ['política de privacidade']);
    assert.deepStrictEqual(falso.estado.salvos, [], 'o ensaio não salva');
    assert.strictEqual(falso.estado.envios, 0, 'o ensaio não envia');
    for (const aba of ['listagem', 'privacidade']) assert(fs.statSync(path.join(evidencias, `${aba}.png`)).size > 500, `print da aba ${aba}`);
    assert.strictEqual(fs.statSync(evidencias).mode & 0o777, 0o700);
    for (const nome of fs.readdirSync(evidencias)) assert.strictEqual(fs.statSync(path.join(evidencias, nome)).mode & 0o777, 0o600, nome);
  });
  assert.match(linhas.join('\n'), /ensaio: parei antes de salvar/);
}

async function semMudancaDeTextoMasComEnvioPendenteSoEnvia(ficha) {
  const { linhas, registrar } = registros();
  await comOPainelFalso({ loja: { texto: textosDaFicha(ficha), enviarTravado: true, situacao: 'rascunho' } }, async ({ abrir, falso, pasta }) => {
    const arquivoDoEstado = novoEstado(pasta);
    guardarEstado(arquivoDoEstado, { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: true });
    const travado = await sincronizar({ ficha, painel: await abrir(), estado: lerEstado(arquivoDoEstado), guardarOEstado: novo => guardarEstado(arquivoDoEstado, novo), ensaio: false, pastaDasEvidencias: pasta, registrar });
    assert.deepStrictEqual({ enviou: travado.enviou, mudou: travado.mudou }, { enviou: false, mudou: false });
    assert.strictEqual(lerEstado(arquivoDoEstado).pendenteDeEnvio, true, 'o envio que o painel não deixou segue pendente');
    assert.deepStrictEqual(falso.estado.salvos, [], 'não salva de novo o que já estava salvo');
    falso.destravarOEnvio();
    const livre = await sincronizar({ ficha, painel: await abrir(), estado: lerEstado(arquivoDoEstado), guardarOEstado: novo => guardarEstado(arquivoDoEstado, novo), ensaio: false, pastaDasEvidencias: pasta, registrar });
    assert.strictEqual(livre.enviou, true);
    assert.strictEqual(lerEstado(arquivoDoEstado).pendenteDeEnvio, false);
    assert.strictEqual(falso.estado.envios, 1);
    assert.deepStrictEqual(falso.estado.salvos, []);
  });
  assert.match(linhas.join('\n'), /não foi enviado para revisão: o painel não deixa enviar agora/);
}

async function seOPainelNaoConfirmaOSalvamentoNadaVaiParaRevisao(ficha) {
  const { registrar } = registros();
  await comOPainelFalso({ loja: { texto: { ...textosDaFicha(ficha), descricao: 'velha' }, salvarSemConfirmar: true } }, async ({ abrir, falso, pasta }) => {
    const arquivoDoEstado = novoEstado(pasta);
    guardarEstado(arquivoDoEstado, { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false });
    const rodar = async () => sincronizar({ ficha, painel: await abrir(), estado: lerEstado(arquivoDoEstado), guardarOEstado: novo => guardarEstado(arquivoDoEstado, novo), ensaio: false, pastaDasEvidencias: pasta, registrar });
    await assert.rejects(rodar(), /não confirmou que salvou o rascunho/);
    assert.strictEqual(falso.estado.envios, 0);
    assert.strictEqual(lerEstado(arquivoDoEstado).pendenteDeEnvio, true, 'o painel pode ter salvado: o envio fica pendente');
    assert.strictEqual((await rodar()).enviou, true, 'o rascunho que o painel salvou é enviado na vez seguinte');
    assert.strictEqual(falso.estado.envios, 1);
    assert.strictEqual(falso.estado.salvos.length, 1);
  });
}

async function envioQueOPainelNaoMostraEmRevisaoNaoViraEnviado(ficha) {
  const { registrar } = registros();
  await comOPainelFalso({ loja: { texto: { ...textosDaFicha(ficha), descricao: 'velha' }, semRevisao: true } }, async ({ abrir, falso, pasta }) => {
    const arquivoDoEstado = novoEstado(pasta);
    guardarEstado(arquivoDoEstado, { imagens: hashesDasImagens(ficha.imagens), pendenteDeEnvio: false });
    const rodar = async () => sincronizar({ ficha, painel: await abrir(), estado: lerEstado(arquivoDoEstado), guardarOEstado: novo => guardarEstado(arquivoDoEstado, novo), ensaio: false, pastaDasEvidencias: pasta, registrar });
    await assert.rejects(rodar(), /não mostrou a ficha em revisão/);
    assert.strictEqual(lerEstado(arquivoDoEstado).pendenteDeEnvio, true, 'o rascunho ficou salvo e o envio segue pendente, sem virar "enviado"');
    assert.strictEqual(falso.estado.salvos.length, 1);
    await rodar();
    assert(jaSincronizada(ficha, lerEstado(arquivoDoEstado)), 'o status "em revisão" encerra a pendência');
    assert.strictEqual(falso.estado.envios, 1, 'sem outro envio');
  });
}

async function leASituacaoNaAbaStatus() {
  for (const [situacao, esperada] of [['publicada', SITUACOES.publicada], ['rascunho', SITUACOES.rascunho], ['emRevisao', SITUACOES.emRevisao], ['estranha', null]]) {
    const lida = await comOPainelFalso({ loja: { situacao } }, async ({ abrir }) => (await abrir()).lerSituacao());
    assert.strictEqual(lida, esperada, situacao);
  }
}

async function nemAInspecaoNemOPrintMostramAConta() {
  const comAConta = conta => comOPainelFalso({ loja: { conta, texto: { politica: conta } } }, async ({ abrir, pasta }) => {
    const painel = await abrir();
    const inspecao = JSON.stringify(await painel.inspecionar());
    const arquivos = await painel.guardarPrints(path.join(pasta, 'ev'));
    return { inspecao, prints: arquivos.map(arquivo => hashDo(arquivo)) };
  });
  const [uma, outra] = [await comAConta('fulano@exemplo.test'), await comAConta('sicran@exemplo.test')];
  assert.doesNotMatch(uma.inspecao, /fulano|exemplo\.test/i);
  assert.match(uma.inspecao, /Avisar \[e-mail\]/);
  assert.match(uma.inspecao, /Save draft/);
  assert.match(uma.inspecao, /Privacy policy URL/);
  assert.deepStrictEqual(uma.prints, outra.prints, 'o print é o mesmo para duas contas: o e-mail não está nele');
}

async function perfilSemLoginDizComoRefazer(ficha) {
  await comOPainelFalso({ loja: { deslogado: true } }, async ({ abrir, falso }) => {
    await assert.rejects(abrir(), error => error instanceof PerfilSemLogin && /não está logado .* --entrar/.test(error.message));
    assert.deepStrictEqual(falso.estado.salvos, []);
  });
}

async function campoQueOPainelNaoTemNaoSalvaNada(ficha) {
  await comOPainelFalso({ loja: { texto: { ...textosDaFicha(ficha), descricao: 'velha' }, semCampo: 'descricao' } }, async ({ abrir, falso }) => {
    await assert.rejects(async () => (await abrir()).ler(ficha), /não tem o campo "descricao" como o script espera/);
    assert.deepStrictEqual(falso.estado.salvos, []);
    assert.strictEqual(falso.estado.envios, 0);
  });
}

async function capturaAntigaQueNaoSaiNaoSeguePraSalvar(ficha) {
  const { registrar } = registros();
  await comOPainelFalso({ loja: { texto: textosDaFicha(ficha), capturasTravadas: true } }, async ({ abrir, falso, pasta }) => {
    await assert.rejects(sincronizar({ ficha, painel: await abrir(), estado: {}, guardarOEstado: () => assert.fail('sem trocar as imagens o estado não muda'), ensaio: false, pastaDasEvidencias: pasta, registrar }), /as capturas antigas não saem do painel/);
    assert.deepStrictEqual(falso.estado.salvos, []);
    assert.strictEqual(falso.estado.envios, 0);
  });
}

async function semAsVariaveisDeAmbienteNemAbreONavegador() {
  await assert.rejects(principal(['--ensaio'], {}, () => {}), /faltam variáveis de ambiente: PM_LOJA_PERFIL, PM_LOJA_EDITOR/);
  await assert.rejects(principal([], { PM_LOJA_PERFIL: '/tmp/x' }, () => {}), /faltam variáveis de ambiente: PM_LOJA_EDITOR/);
}

async function principal_(ficha) {
  const { configuracaoDoAmbiente } = require('./sincronizar.js');
  const configuracao = configuracaoDoAmbiente({ PM_LOJA_PERFIL: '/dados/perfil', PM_LOJA_EDITOR: ' ed1 ' });
  assert.deepStrictEqual(configuracao, { perfil: '/dados/perfil', editor: 'ed1', id: 'ohpoogiccjmdgilgegholdidgfhjkadf', estado: '/dados/ficha-estado.json', evidencias: '/dados/ficha-evidencias' });
  assert(ficha);
}

const SO_ESTES = process.argv.slice(2);
const cenario = (funcao, ficha) => (!SO_ESTES.length || SO_ESTES.includes(funcao.name) ? funcao(ficha) : null);

(async () => {
  const ficha = fichaDoRepositorio(RAIZ);
  const pastaDoPerfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-painel-perfil-'));
  contextoDosTestes = await lancarComOPerfil({ perfil: path.join(pastaDoPerfil, 'perfil') });
  await contextoDosTestes.route('https://accounts.google.com/**', rota => rota.fulfill({ contentType: 'text/html', body: '<h1>Entrar</h1>' }));
  await cenario(semAsVariaveisDeAmbienteNemAbreONavegador, ficha);
  await cenario(principal_, ficha);
  await cenario(oPerfilPersistenteGuardaOQueOPainelGuarda, ficha);
  await cenario(lePeloRotuloDeCadaAba, ficha);
  await cenario(oPainelIgualAoRepositorioNaoSalvaNemEnvia, ficha);
  await cenario(oQueDifereEPreenchidoSalvoEEnviadoUmaVez, ficha);
  await cenario(oEnsaioParaAntesDeSalvarEGuardaOPrint, ficha);
  await cenario(semMudancaDeTextoMasComEnvioPendenteSoEnvia, ficha);
  await cenario(seOPainelNaoConfirmaOSalvamentoNadaVaiParaRevisao, ficha);
  await cenario(envioQueOPainelNaoMostraEmRevisaoNaoViraEnviado, ficha);
  await cenario(leASituacaoNaAbaStatus, ficha);
  await cenario(nemAInspecaoNemOPrintMostramAConta, ficha);
  await cenario(perfilSemLoginDizComoRefazer, ficha);
  await cenario(campoQueOPainelNaoTemNaoSalvaNada, ficha);
  await cenario(capturaAntigaQueNaoSaiNaoSeguePraSalvar, ficha);
  console.log('ok test_painel');
})().catch(erro => {
  console.error(erro);
  process.exitCode = 1;
}).finally(async () => {
  await contextoDosTestes?.close();
});
