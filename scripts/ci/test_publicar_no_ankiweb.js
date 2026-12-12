'use strict';

const assert = require('assert');
const { decidirAnkiWeb } = require('./publicacao-decisao.js');
const { faltasDoCorpo } = require('./registro-da-pr.js');
const { SEGREDOS, segredosQueFaltam, mensagemDeSegredos, corpoDaPr, abrirAPrDoMod, executar } = require('./publicar-no-ankiweb.js');
const { esconder, enviarAoAnkiWeb } = require('./ankiweb-navegador.js');

const USUARIO = 'dona@exemplo.com';
const SENHA = 'senha-secreta-de-mentira';
const ENV = { ANKIWEB_USUARIO: USUARIO, ANKIWEB_SENHA: SENHA };

assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.59', noAnkiWeb: '0.4.58' }).publicar, true, 'main maior: publica');
assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.10', noAnkiWeb: '0.4.9' }).publicar, true, 'compara número a número, não texto');
assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.9', noAnkiWeb: '0.4.10' }).publicar, false, '0.4.9 não passa de 0.4.10');
assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.58', noAnkiWeb: '0.4.58' }).publicar, false, 'iguais: nada a enviar');
assert.match(decidirAnkiWeb({ naMain: '0.4.58', noAnkiWeb: '0.4.58' }).motivo, /já serve a versão 0\.4\.58/);
assert.match(decidirAnkiWeb({ naMain: '0.4.1', noAnkiWeb: '0.4.58' }).motivo, /maior que a 0\.4\.1 da main/);
assert.strictEqual(decidirAnkiWeb({ naMain: '0.4.58', noAnkiWeb: '0.4.58', ensaio: true }).publicar, true, 'o ensaio vai até a página de envio mesmo sem versão nova');

assert.deepStrictEqual(SEGREDOS, ['ANKIWEB_USUARIO', 'ANKIWEB_SENHA']);
assert.deepStrictEqual(segredosQueFaltam(ENV), []);
assert.deepStrictEqual(segredosQueFaltam({ ANKIWEB_USUARIO: ' ' }), ['ANKIWEB_USUARIO', 'ANKIWEB_SENHA']);
const aviso = mensagemDeSegredos(['ANKIWEB_SENHA']);
assert(aviso.includes('ANKIWEB_SENHA') && aviso.includes('1108882947') && aviso.includes('gh secret set'), aviso);

function mundo({ naMain = '0.4.59', noAnkiWeb = ['0.4.58', '0.4.58', '0.4.59'], verde = { ok: true, mensagem: '' }, arquivoMudou = true } = {}) {
  const feito = { chamadas: [], leituras: 0, pr: null, enviado: null };
  const ambiente = {
    lerConfiguracao: () => `VERSAO = "${naMain}"\n`,
    versaoNoAnkiWeb: async () => ({ versao: noAnkiWeb[Math.min(feito.leituras++, noAnkiWeb.length - 1)] }),
    registrar: () => {},
    verde: () => verde,
    mascarar: segredos => feito.chamadas.push(['mascarar', segredos]),
    empacotar: ensaio => feito.chamadas.push(['empacotar', ensaio]),
    enviar: async pedido => {
      feito.chamadas.push(['enviar', pedido.ensaio]);
      feito.enviado = pedido;
      return { enviado: !pedido.ensaio };
    },
    dormir: async () => feito.chamadas.push(['dormir']),
    refazerOMod: () => feito.chamadas.push(['refazerOMod']),
    arquivoMudou: () => arquivoMudou,
    criarRamo: ramo => feito.chamadas.push(['ramo', ramo]),
    commitar: assunto => feito.chamadas.push(['commit', assunto]),
    empurrar: ramo => feito.chamadas.push(['push', ramo]),
    abrirPr: pedido => {
      feito.pr = pedido;
      return 'https://github.com/dono/repo/pull/7';
    },
    urlDaExecucao: 'https://github.com/dono/repo/actions/runs/9',
  };
  return { ambiente, feito };
}
const nomes = feito => feito.chamadas.map(([nome]) => nome);

async function versaoIgualNaoFazNada() {
  const igual = mundo({ naMain: '0.4.58' });
  const parada = await executar({ env: {}, ensaio: false, ambiente: igual.ambiente });
  assert.strictEqual(parada.publicou, false);
  assert.deepStrictEqual(igual.feito.chamadas, [], 'versão igual: não pede segredo, não empacota, não envia');
}

async function semSegredoFalhaAntesDeTudo() {
  const semSegredo = mundo();
  await assert.rejects(executar({ env: { ANKIWEB_USUARIO: USUARIO }, ensaio: false, ambiente: semSegredo.ambiente }), erro => {
    assert.match(erro.message, /faltam segredos.*ANKIWEB_SENHA/);
    assert(!erro.message.includes(USUARIO), 'a mensagem de falta não repete valor nenhum');
    return true;
  });
  assert.deepStrictEqual(semSegredo.feito.chamadas, [], 'com versão nova e sem segredo: falha antes de empacotar ou abrir o navegador');
  const noEnsaio = mundo();
  await assert.rejects(executar({ env: {}, ensaio: true, ambiente: noEnsaio.ambiente }), /faltam segredos.*ANKIWEB_USUARIO, ANKIWEB_SENHA/, 'o ensaio também pede os segredos, pois entra no AnkiWeb');
}

async function pontaQueNaoEVerdeNaoEnvia() {
  const vermelha = mundo({ verde: { ok: false, mensagem: 'bbbbbbb não tem tag verde/*' } });
  const naoVerde = await executar({ env: {}, ensaio: false, ambiente: vermelha.ambiente });
  assert.strictEqual(naoVerde.publicou, false);
  assert.match(naoVerde.motivo, /não está verde.*tag verde/);
  assert.deepStrictEqual(vermelha.feito.chamadas, [], 'ponta que não é verde não envia nada');
}

async function ensaioParaAntesDeEnviar() {
  const ensaio = mundo({ verde: { ok: false, mensagem: 'ponta de PR' } });
  const treino = await executar({ env: ENV, ensaio: true, ambiente: ensaio.ambiente });
  assert.strictEqual(treino.publicou, false);
  assert.match(treino.motivo, /parou antes de enviar/);
  assert.deepStrictEqual(nomes(ensaio.feito), ['mascarar', 'empacotar', 'enviar']);
  assert.strictEqual(ensaio.feito.enviado.ensaio, true);
  assert.strictEqual(ensaio.feito.pr, null, 'o ensaio não abre PR');
}

async function envioRealConfereEAbreAPr() {
  const real = mundo();
  const publicada = await executar({ env: ENV, ensaio: false, ambiente: real.ambiente });
  assert.strictEqual(publicada.publicou, true);
  assert.strictEqual(publicada.versao, '0.4.59');
  assert.strictEqual(publicada.pr.aberta, true);
  assert.deepStrictEqual(nomes(real.feito), ['mascarar', 'empacotar', 'enviar', 'dormir', 'refazerOMod', 'ramo', 'commit', 'push'], 'mascara antes de usar, confere até a página pública servir a versão, e só então refaz o mod e abre a PR');
  assert.deepStrictEqual(real.feito.chamadas[0][1], [USUARIO, SENHA]);
  assert.strictEqual(real.feito.chamadas.find(([nome]) => nome === 'commit')[1], 'Conexão 0.4.59: arquivo com o mod do AnkiWeb');
  assert.strictEqual(real.feito.pr.ramo, 'ankiweb/mod-da-0.4.59');
  assert.strictEqual(real.feito.pr.titulo, 'Conexão 0.4.59: arquivo com o mod do AnkiWeb');
  assert(!real.feito.pr.corpo.includes(SENHA), 'a senha não aparece na PR');
}

async function semAVersaoNoArNaoHaPr() {
  const nuncaNoAr = mundo({ noAnkiWeb: ['0.4.58'] });
  await assert.rejects(executar({ env: ENV, ensaio: false, ambiente: nuncaNoAr.ambiente }), /não passou a servir a versão 0\.4\.59.*0\.4\.58/s);
  assert(!nomes(nuncaNoAr.feito).includes('refazerOMod'), 'sem a versão no ar não há mod');
  assert.strictEqual(nuncaNoAr.feito.pr, null, 'nem PR');
}

async function arquivoIgualNaoViraPr() {
  const igualAoServido = mundo({ arquivoMudou: false });
  const semMudanca = await executar({ env: ENV, ensaio: false, ambiente: igualAoServido.ambiente });
  assert.strictEqual(semMudanca.publicou, true);
  assert.strictEqual(semMudanca.pr.aberta, false);
  assert.strictEqual(igualAoServido.feito.pr, null, 'arquivo que não mudou não vira PR');
}

function corpoDaPrSegueOModelo() {
  const corpo = corpoDaPr('0.4.59', 'https://github.com/dono/repo/actions/runs/9');
  const faltas = faltasDoCorpo({ corpo, rotulos: [], head: 'a'.repeat(40), repositorio: 'dono/repo', lotes: [], caminhosSensiveis: [] });
  assert.deepStrictEqual(faltas, [], 'o corpo da PR automática segue o modelo do Registro da PR');
}

async function principal() {
  await versaoIgualNaoFazNada();
  await semSegredoFalhaAntesDeTudo();
  await pontaQueNaoEVerdeNaoEnvia();
  await ensaioParaAntesDeEnviar();
  await envioRealConfereEAbreAPr();
  await semAVersaoNoArNaoHaPr();
  await arquivoIgualNaoViraPr();
  corpoDaPrSegueOModelo();
  assert.strictEqual(esconder(`erro com ${USUARIO} e ${SENHA}`, [USUARIO, SENHA, undefined, '']), 'erro com *** e ***');
  await navegadorComFalso();
  console.log('publicar-no-ankiweb: ok');
}

principal().catch(erro => {
  console.error(erro);
  process.exit(1);
});

function localizadorFalso(registro, nome, { semArquivo = false, quantos = 1, valor = '', texto = '' } = {}) {
  const este = {
    first: () => este,
    last: () => este,
    filter: () => este,
    async fill(preenchido) { registro.preenchidos.push([nome, preenchido]); },
    async click() { registro.cliques.push(nome); },
    async count() { return quantos; },
    async inputValue() { return valor; },
    async innerText() { return texto; },
    async waitFor() { if (semArquivo) throw new Error(`Timeout ao esperar o arquivo com ${SENHA}`); },
    async setInputFiles(caminho) { registro.arquivos.push(caminho); },
    async screenshot(opcoes) { registro.telas.push(opcoes); },
  };
  return este;
}

function paginaFalsa(registro, { campos, semArquivo, loginRecusado, avisoDeErro }) {
  const localizador = (nome, extra) => localizadorFalso(registro, nome, { semArquivo, ...extra });
  const doCampo = rotulo => {
    const achado = Object.entries(campos).find(([chave]) => rotulo.test(chave));
    return localizador(`rotulo:${rotulo}`, { quantos: achado ? 1 : 0, valor: achado ? achado[1] : '' });
  };
  return {
    async goto(url) { registro.goto.push(url); },
    getByPlaceholder: nome => localizador(`placeholder:${nome}`),
    getByRole: (_papel, { name }) => localizador(`botao:${name}`),
    getByLabel: doCampo,
    locator: seletor => (/alert/.test(seletor) ? localizador('erro', { quantos: avisoDeErro ? 1 : 0, texto: avisoDeErro }) : localizador(seletor)),
    async waitForURL() { if (loginRecusado) throw new Error(`Timeout com ${USUARIO}`); },
    async waitForLoadState() {},
  };
}

function umaPagina({ campos = {}, semArquivo = false, loginRecusado = false, avisoDeErro = null } = {}) {
  const registro = { goto: [], preenchidos: [], arquivos: [], cliques: [], telas: [] };
  const pagina = paginaFalsa(registro, { campos, semArquivo, loginRecusado, avisoDeErro });
  const fechado = { sim: false };
  const lancar = async () => ({ newContext: async () => ({ newPage: async () => pagina }), close: async () => { fechado.sim = true; } });
  return { registro, lancar, fechado };
}

async function navegadorComFalso() {
  const pedido = { arquivo: '/tmp/x.ankiaddon', usuario: USUARIO, senha: SENHA, destinoDaTela: '/tmp/tela.png', avisar: () => {} };

  const ensaio = umaPagina({ campos: { 'Title': 'PerpetualMiner', 'Description': '', 'Support page': 'https://x' } });
  const feito = await enviarAoAnkiWeb({ ...pedido, ensaio: true, lancar: ensaio.lancar });
  assert.strictEqual(feito.enviado, false);
  assert.deepStrictEqual(ensaio.registro.preenchidos.slice(0, 2).map(([nome, valor]) => [nome, valor]), [['placeholder:Email', USUARIO], ['placeholder:Password', SENHA]], 'entra com os dois segredos');
  assert.deepStrictEqual(ensaio.registro.arquivos, ['/tmp/x.ankiaddon']);
  assert.deepStrictEqual(feito.campos.mantidos, ['título', 'página de suporte'], 'o que a página já tinha fica como está');
  assert.deepStrictEqual(feito.campos.preenchidos, ['descrição'], 'só o campo vazio é preenchido, com o texto de docs/ankiweb/pagina.html');
  assert(ensaio.registro.preenchidos.find(([nome]) => /description/i.test(nome))[1].includes('Needs the PerpetualMiner Chrome extension'));
  assert.deepStrictEqual(ensaio.registro.cliques, ['botao:Log In'], 'o ensaio clica só em Log In, nunca no envio');
  assert.strictEqual(ensaio.registro.telas.length, 1, 'guarda a tela do formulário');
  assert.strictEqual(ensaio.registro.telas[0].path, '/tmp/tela.png');
  assert(ensaio.registro.telas[0].mask.length === 1, 'o campo de senha, se houver, sai mascarado');
  assert(ensaio.fechado.sim, 'fecha o navegador');
  assert(ensaio.registro.goto.some(url => url.includes('/shared/upload?id=1108882947')));

  const real = umaPagina();
  assert.strictEqual((await enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: real.lancar })).enviado, true);
  assert(/^botao:\/upload/.test(real.registro.cliques[1]) || real.registro.cliques.length === 2, 'o envio real clica no botão do formulário');

  const recusado = umaPagina({ loginRecusado: true });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: recusado.lancar }), erro => {
    assert.match(erro.message, /não deixou entrar/);
    assert(!erro.message.includes(USUARIO) && !erro.message.includes(SENHA));
    return true;
  });
  assert.strictEqual(recusado.registro.telas.length, 0, 'sem entrar não há print (a tela de login teria o e-mail)');
  assert(recusado.fechado.sim);

  const mudou = umaPagina({ semArquivo: true });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: mudou.lancar }), erro => {
    assert.match(erro.message, /não tem o campo de arquivo/);
    assert(!erro.message.includes(SENHA));
    return true;
  });

  const recusa = umaPagina({ avisoDeErro: `Versão repetida ${SENHA}` });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: recusa.lancar }), erro => /recusou o envio: Versão repetida \*\*\*/.test(erro.message));
}
