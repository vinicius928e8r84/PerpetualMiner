'use strict';

const assert = require('assert');
const { decidirAnkiWeb } = require('./publicacao-decisao.js');
const { SEGREDOS, AMBIENTE_DOS_SEGREDOS, segredosQueFaltam, mensagemDeSegredos, executar } = require('./publicar-no-ankiweb.js');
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
assert(aviso.includes(`Environment "${AMBIENTE_DOS_SEGREDOS}"`) && aviso.includes('--env publicacao') && aviso.includes('não nos segredos do repositório'), 'a mensagem manda criar os segredos no Environment, não no repositório');
assert.strictEqual(AMBIENTE_DOS_SEGREDOS, 'publicacao');

function mundo({ naMain = '0.4.59', noAnkiWeb = ['0.4.58', '0.4.58', '0.4.59'], verde = { ok: true, mensagem: '' }, arquivoDoAnkiWebFalha = false } = {}) {
  const feito = { chamadas: [], leituras: 0, enviado: null };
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
    guardarOArquivoDoAnkiWeb: () => {
      feito.chamadas.push(['guardarOArquivoDoAnkiWeb']);
      if (arquivoDoAnkiWebFalha) throw new Error('o AnkiWeb não deu o arquivo');
    },
  };
  return { ambiente, feito };
}
const nomes = feito => feito.chamadas.map(([nome]) => nome);

async function versaoIgualSoGuardaOArquivoDoAnkiWeb() {
  const igual = mundo({ naMain: '0.4.58' });
  const parada = await executar({ env: {}, ensaio: false, ambiente: igual.ambiente });
  assert.strictEqual(parada.publicou, false);
  assert.deepStrictEqual(nomes(igual.feito), ['guardarOArquivoDoAnkiWeb'], 'versão igual: não pede segredo, não empacota, não envia; só deixa o arquivo do AnkiWeb com o mod (é o que recupera um envio que falhou depois de subir)');
  const maiorNoAnkiWeb = mundo({ naMain: '0.4.58', noAnkiWeb: ['0.4.59'] });
  await executar({ env: {}, ensaio: false, ambiente: maiorNoAnkiWeb.ambiente });
  assert.deepStrictEqual(maiorNoAnkiWeb.feito.chamadas, [], 'o AnkiWeb à frente da main: nada a guardar nem a enviar');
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
}

async function envioRealConfereEGuardaOArquivo() {
  const real = mundo();
  const publicada = await executar({ env: ENV, ensaio: false, ambiente: real.ambiente });
  assert.strictEqual(publicada.publicou, true);
  assert.strictEqual(publicada.versao, '0.4.59');
  assert.deepStrictEqual(nomes(real.feito), ['mascarar', 'empacotar', 'enviar', 'dormir', 'guardarOArquivoDoAnkiWeb'], 'mascara antes de usar, confere até a página pública servir a versão, e só então guarda o arquivo com o mod');
  assert.deepStrictEqual(real.feito.chamadas[0][1], [USUARIO, SENHA]);
}

async function semAVersaoNoArNaoGuardaNada() {
  const nuncaNoAr = mundo({ noAnkiWeb: ['0.4.58'] });
  await assert.rejects(executar({ env: ENV, ensaio: false, ambiente: nuncaNoAr.ambiente }), /não passou a servir a versão 0\.4\.59.*0\.4\.58/s);
  assert(!nomes(nuncaNoAr.feito).includes('guardarOArquivoDoAnkiWeb'), 'sem a versão no ar não há arquivo com o mod');
}

async function falhaDepoisDoEnvioAchaOCaminhoNaExecucaoSeguinte() {
  const primeira = mundo({ arquivoDoAnkiWebFalha: true });
  await assert.rejects(executar({ env: ENV, ensaio: false, ambiente: primeira.ambiente }), /não deu o arquivo/, 'o passo depois do envio que falha avisa em vez de calar');
  assert(nomes(primeira.feito).includes('enviar'), 'o envio já tinha acontecido');
  const seguinte = mundo({ naMain: '0.4.59', noAnkiWeb: ['0.4.59'] });
  const retomada = await executar({ env: {}, ensaio: false, ambiente: seguinte.ambiente });
  assert.strictEqual(retomada.publicou, false);
  assert.deepStrictEqual(nomes(seguinte.feito), ['guardarOArquivoDoAnkiWeb'], 'na execução seguinte o AnkiWeb já serve a versão: não reenvia, e refaz o arquivo guardado, sem pedir segredo');
}

async function principal() {
  const vigia = setTimeout(() => {
    console.error('publicar-no-ankiweb: o teste travou esperando uma resposta que nunca chega');
    process.exit(1);
  }, 60000);
  await versaoIgualSoGuardaOArquivoDoAnkiWeb();
  await semSegredoFalhaAntesDeTudo();
  await pontaQueNaoEVerdeNaoEnvia();
  await ensaioParaAntesDeEnviar();
  await envioRealConfereEGuardaOArquivo();
  await semAVersaoNoArNaoGuardaNada();
  await falhaDepoisDoEnvioAchaOCaminhoNaExecucaoSeguinte();
  assert.strictEqual(esconder(`erro com ${USUARIO} e ${SENHA}`, [USUARIO, SENHA, undefined, '']), 'erro com *** e ***');
  await navegadorComFalso();
  await saveDoAnkiWeb();
  clearTimeout(vigia);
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

const RESPOSTA_DO_SAVE = { url: 'https://ankiweb.net/svc/shared/upload-addon', metodo: 'POST', status: 200 };
const PAGINA_DEPOIS_DO_SAVE = 'https://ankiweb.net/shared/info/1108882947?cb=123';

function paginaFalsa(registro, { campos, semArquivo, loginRecusado, respostas, enderecoDepoisDoSave, fechado, telaDepoisFalha }) {
  const localizador = (nome, extra) => localizadorFalso(registro, nome, { semArquivo, ...extra });
  const doCampo = rotulo => {
    const achado = Object.entries(campos).find(([chave]) => rotulo.test(chave));
    return localizador(`rotulo:${rotulo}`, { quantos: achado ? 1 : 0, valor: achado ? achado[1] : '' });
  };
  return {
    async goto(url) { registro.goto.push(url); },
    getByPlaceholder: nome => localizador(`placeholder:${nome}`),
    getByRole: (_papel, { name, exact }) => {
      const botao = localizador(`botao:${name}`);
      if (name !== 'Save') return botao;
      return { ...botao, async click() { registro.cliques.push(`botao:${name}${exact ? ':exato' : ''}`); registro.clicouNoSave = true; } };
    },
    url: () => (registro.clicouNoSave ? enderecoDepoisDoSave : 'https://ankiweb.net/'),
    waitForResponse(predicado, opcoes) {
      registro.esperaPelaResposta = opcoes && opcoes.timeout;
      return new Promise((resolver, rejeitar) => setTimeout(() => {
        const achada = registro.clicouNoSave && respostas.map(r => ({ url: () => r.url, status: () => r.status, request: () => ({ method: () => r.metodo }), text: async () => (typeof r.texto === 'function' ? r.texto() : r.texto || '') })).find(predicado);
        if (!achada) return rejeitar(new Error(`Timeout esperando a resposta com ${SENHA}`));
        registro.respostaEntregueComNavegadorAberto = !fechado.sim;
        registro.respostaConsumida = true;
        return resolver(achada);
      }, 20));
    },
    async screenshot(opcoes) {
      if (telaDepoisFalha) throw new Error(`o print falhou com ${SENHA}`);
      registro.telasDepois.push(opcoes);
    },
    getByLabel: doCampo,
    locator: seletor => localizador(seletor),
    async waitForURL(predicado, opcoes) {
      if (registro.clicouNoSave) registro.esperaPelaPagina = opcoes && opcoes.timeout;
      if (loginRecusado) throw new Error(`Timeout com ${USUARIO}`);
      if (!predicado(registro.clicouNoSave ? enderecoDepoisDoSave : 'https://ankiweb.net/')) throw new Error(`Timeout com ${SENHA}`);
    },
    async waitForLoadState() {},
  };
}

function umaPagina({ campos = {}, semArquivo = false, loginRecusado = false, respostas = [RESPOSTA_DO_SAVE], enderecoDepoisDoSave = PAGINA_DEPOIS_DO_SAVE, telaDepoisFalha = false } = {}) {
  const registro = { goto: [], preenchidos: [], arquivos: [], cliques: [], telas: [], telasDepois: [], clicouNoSave: false, respostaConsumida: false, respostaEntregueComNavegadorAberto: null };
  const fechado = { sim: false };
  const pagina = paginaFalsa(registro, { campos, semArquivo, loginRecusado, respostas, enderecoDepoisDoSave, fechado, telaDepoisFalha });
  const lancar = async () => ({ newContext: async () => ({ newPage: async () => pagina }), close: async () => { fechado.sim = true; } });
  return { registro, lancar, fechado };
}

const pedido = { arquivo: '/tmp/x.ankiaddon', usuario: USUARIO, senha: SENHA, destinoDaTela: '/tmp/tela.png', avisar: () => {} };

async function navegadorComFalso() {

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
}

async function saveDoAnkiWeb() {
  const real = umaPagina();
  assert.strictEqual((await enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: real.lancar })).enviado, true);
  assert.deepStrictEqual(real.registro.cliques, ['botao:Log In', 'botao:Save:exato'], 'o envio real clica no botão exatamente Save');
  assert.strictEqual(real.registro.respostaConsumida, true, 'só termina depois de ver a resposta do POST /svc/shared/upload-addon');
  assert.strictEqual(real.registro.respostaEntregueComNavegadorAberto, true, 'o navegador segue aberto até a resposta chegar');
  assert.strictEqual(real.registro.esperaPelaResposta, 45000, 'espera a resposta do Save por 45 s: o Save sobe o pacote inteiro, e uma espera curta daria falha onde o envio deu certo');
  assert.strictEqual(real.registro.esperaPelaPagina, 45000, 'espera a página de informações por 45 s depois do 200');
  assert.strictEqual(real.registro.telasDepois.length, 1, 'guarda um print depois do Save');
  assert.strictEqual(real.registro.telasDepois[0].path, '/tmp/tela-depois.png');
  assert.strictEqual(real.registro.telasDepois[0].mask.length, 2, 'o print de depois sai sem o campo de senha e sem a barra da conta');

  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: umaPagina({ respostas: [] }).lancar }), erro => {
    assert.match(erro.message, /não respondeu ao Save/, 'sem resposta do POST: erro, não sucesso');
    assert(!erro.message.includes(SENHA));
    return true;
  });
  const outraRota = umaPagina({ respostas: [{ ...RESPOSTA_DO_SAVE, url: 'https://ankiweb.net/svc/shared/outra-coisa' }, { ...RESPOSTA_DO_SAVE, metodo: 'GET' }] });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: outraRota.lancar }), /não respondeu ao Save/, 'só vale o POST de /svc/shared/upload-addon');

  const recusa = umaPagina({ respostas: [{ ...RESPOSTA_DO_SAVE, status: 413, texto: `Versão repetida ${SENHA}` }] });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: recusa.lancar }), erro => /recusou o envio \(HTTP 413\): Versão repetida \*\*\*/.test(erro.message), 'o motivo é o corpo da resposta, que é o texto que o AnkiWeb põe no alert()');
  assert.strictEqual(recusa.registro.telasDepois.length, 1, 'também guarda o print quando o envio falha');
  assert(recusa.fechado.sim);
  const corpoQueNaoChega = umaPagina({ respostas: [{ ...RESPOSTA_DO_SAVE, status: 403, texto: () => new Promise(() => {}) }] });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: corpoQueNaoChega.lancar }), /recusou o envio \(HTTP 403\)$/, 'o 403 leva a página ao login e o corpo da resposta nunca chega: a recusa sai sem o motivo, em vez de esperar sem fim');
  for (const status of [400, 403, 500]) {
    await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: umaPagina({ respostas: [{ ...RESPOSTA_DO_SAVE, status }] }).lancar }), new RegExp(`recusou o envio \\(HTTP ${status}\\)$`), "sem corpo na resposta, sem detalhe");
  }

  const semNavegar = umaPagina({ enderecoDepoisDoSave: 'https://ankiweb.net/shared/upload?id=1108882947' });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: semNavegar.lancar }), erro => {
    assert.match(erro.message, /respondeu 200 ao Save, mas a página não foi para \/shared\/info\/1108882947/);
    assert(!erro.message.includes(SENHA));
    return true;
  });

  const semPrint = umaPagina({ telaDepoisFalha: true });
  const avisos = [];
  assert.strictEqual((await enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: semPrint.lancar, avisar: linha => avisos.push(linha) })).enviado, true, 'um print que falha não derruba um envio que deu certo');
  assert(avisos.some(linha => /não deu para guardar o print depois do Save/.test(linha)), 'o print que falha vira um aviso');
  const recusaSemPrint = umaPagina({ telaDepoisFalha: true, respostas: [{ ...RESPOSTA_DO_SAVE, status: 413, texto: 'Versão repetida' }] });
  await assert.rejects(enviarAoAnkiWeb({ ...pedido, ensaio: false, lancar: recusaSemPrint.lancar }), erro => {
    assert.match(erro.message, /recusou o envio \(HTTP 413\): Versão repetida/, 'o print que falha não troca o erro do Save');
    return true;
  });

  const ensaioNaoClicaNoSave = umaPagina();
  await enviarAoAnkiWeb({ ...pedido, ensaio: true, lancar: ensaioNaoClicaNoSave.lancar });
  assert.strictEqual(ensaioNaoClicaNoSave.registro.clicouNoSave, false, 'o ensaio nunca clica em Save');
  assert.strictEqual(ensaioNaoClicaNoSave.registro.telasDepois.length, 0);
}
