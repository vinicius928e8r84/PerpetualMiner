'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { PROJETO, ARQUIVO_DAS_REGRAS, normalizar, impressaoDoTexto, lerConta, principal, sincronizar } = require('./regras-do-firestore.js');

const RAIZ = path.resolve(__dirname, '..', '..');
const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
const EMAIL = ['publicador', 'perpetualminer-4c219.iam.gserviceaccount.com'].join('@');
const CAMPO_DO_ACESSO = ['access', 'token'].join('_');
const ACESSO = 'acesso-de-teste-1';
const contaEmJson = (extra = {}) => JSON.stringify({ type: 'service_account', project_id: PROJETO, client_email: EMAIL, private_key: privateKey, ...extra });
const REGRAS_DA_MAIN = fs.readFileSync(path.join(RAIZ, ARQUIVO_DAS_REGRAS), 'utf8');
const REGRAS_ANTIGAS = "rules_version = '2';\nservice cloud.firestore { match /databases/{d}/documents { match /usuarios/{u}/{x=**} { allow read, write: if request.auth.uid == u; } } }\n";
const AGORA = Date.UTC(2026, 11, 13, 12, 0);

const responder = (status, json) => ({ status, text: async () => JSON.stringify(json) });
const NAO_EXISTE = () => responder(404, { error: { message: 'não existe' } });

function rotasDoFirebase(estado) {
  const projeto = `/v1/projects/${PROJETO}`;
  return {
    'POST /token': (corpo, cabecalhos) => {
      assert.strictEqual(cabecalhos['content-type'], 'application/x-www-form-urlencoded', 'o Google lê o pedido de token como JSON se faltar o tipo do formulário');
      estado.pedidoDeToken = new URLSearchParams(corpo);
      return responder(200, { [CAMPO_DO_ACESSO]: ACESSO });
    },
    [`GET ${projeto}/releases/cloud.firestore`]: () => (estado.release ? responder(200, { name: 'x', rulesetName: `projects/${PROJETO}/rulesets/1` }) : NAO_EXISTE()),
    [`GET ${projeto}/rulesets/N`]: () => responder(200, { source: { files: [{ name: 'firestore.rules', content: estado.noAr }] } }),
    [`POST ${projeto}/rulesets`]: (corpo) => {
      const conteudo = JSON.parse(corpo).source.files[0].content;
      estado.rulesets.push(conteudo);
      estado.proximo = { name: `projects/${PROJETO}/rulesets/${estado.rulesets.length + 1}`, conteudo };
      return responder(200, { name: estado.proximo.name });
    },
    [`PATCH ${projeto}/releases/cloud.firestore`]: () => {
      if (!estado.release) return NAO_EXISTE();
      estado.noAr = estado.proximo.conteudo;
      return responder(200, {});
    },
    [`POST ${projeto}/releases`]: () => {
      estado.release = true;
      estado.noAr = estado.proximo.conteudo;
      return responder(200, {});
    },
  };
}

function firebaseDeMentira({ noAr = REGRAS_ANTIGAS, release = true, falha = {} } = {}) {
  const estado = { noAr, release, chamadas: [], rulesets: [] };
  const rotas = rotasDoFirebase(estado);
  const fetch = async (url, { method, headers = {}, body } = {}) => {
    estado.chamadas.push({ metodo: method, url, autorizacao: headers.authorization, corpo: body });
    const chave = `${method} ${url.replace(/^https:\/\/[^/]+/, '').replace(/rulesets\/\d+/, 'rulesets/N')}`;
    if (falha[chave]) return responder(...falha[chave]);
    const autorizado = chave === 'POST /token' || headers.authorization === `Bearer ${ACESSO}`;
    if (!autorizado) return responder(401, { error: { message: 'sem acesso' } });
    return (rotas[chave] ?? (() => responder(500, { error: { message: `rota que o teste não conhece: ${chave}` } })))(body, headers);
  };
  return { estado, fetch };
}

const ambienteDe = (firebase, { conta = contaEmJson(), regras = REGRAS_DA_MAIN } = {}) => ({ fetch: firebase.fetch, agora: () => AGORA, conta, lerRegras: () => regras });
const metodosEscritos = estado => estado.chamadas.filter(chamada => chamada.metodo !== 'GET' && !chamada.url.includes('oauth2')).map(chamada => `${chamada.metodo} ${chamada.url.split('/v1/')[1]}`);
const recusa = async (promessa, trecho) => {
  const erro = await promessa.then(() => null, falha => falha);
  assert.ok(erro, `deveria recusar (${trecho})`);
  assert.match(erro.message, trecho);
  return erro;
};

async function regrasDiferentesSaoPublicadasEReleidas() {
  const firebase = firebaseDeMentira();
  const resultado = await sincronizar(ambienteDe(firebase));
  assert.strictEqual(resultado.publicou, true);
  assert.deepStrictEqual(metodosEscritos(firebase.estado), [`POST projects/${PROJETO}/rulesets`, `PATCH projects/${PROJETO}/releases/cloud.firestore`]);
  assert.strictEqual(firebase.estado.rulesets[0], REGRAS_DA_MAIN, 'o que sobe é o arquivo da main, sem mudar nada');
  assert.strictEqual(impressaoDoTexto(firebase.estado.noAr), impressaoDoTexto(REGRAS_DA_MAIN));
  const pedido = firebase.estado.pedidoDeToken;
  assert.strictEqual(pedido.get('grant_type'), 'urn:ietf:params:oauth:grant-type:jwt-bearer');
  const [cabecalho, corpo, assinatura] = pedido.get('assertion').split('.');
  assert.ok(crypto.createVerify('RSA-SHA256').update(`${cabecalho}.${corpo}`).verify(publicKey, Buffer.from(assinatura, 'base64url')), 'o pedido de token é assinado com a chave da conta');
  const claims = JSON.parse(Buffer.from(corpo, 'base64url'));
  assert.strictEqual(claims.iss, EMAIL);
  assert.strictEqual(claims.aud, 'https://oauth2.googleapis.com/token');
  assert.strictEqual(claims.exp - claims.iat, 600);
  assert.strictEqual(claims.iat, AGORA / 1000);
}

async function regrasIguaisNaoPublicamNada() {
  const firebase = firebaseDeMentira({ noAr: REGRAS_DA_MAIN.replace(/\n/g, '\r\n') + '\n\n' });
  const resultado = await sincronizar(ambienteDe(firebase));
  assert.strictEqual(resultado.publicou, false, 'só a quebra de linha e o espaço no fim diferem: é a mesma regra');
  assert.strictEqual(resultado.igual, true);
  assert.deepStrictEqual(metodosEscritos(firebase.estado), []);
  const alterada = firebaseDeMentira({ noAr: REGRAS_DA_MAIN.replace('request.auth != null', 'true') });
  assert.strictEqual((await sincronizar(ambienteDe(alterada))).publicou, true, 'uma regra mudada à mão no console é refeita pela da main');
}

async function soLerNuncaEscreve() {
  const firebase = firebaseDeMentira();
  const linhas = [];
  const avisos = [];
  const resultado = await principal(['ler'], ambienteDe(firebase), linha => linhas.push(linha), linha => avisos.push(linha));
  assert.strictEqual(resultado.publicou, false);
  assert.strictEqual(linhas.length, 1, 'o que vai para GITHUB_OUTPUT é só a linha nome=valor; o texto para humanos vai para o aviso');
  assert.strictEqual(avisos.length, 1);
  assert.deepStrictEqual(metodosEscritos(firebase.estado), []);
  assert.ok(linhas.includes(`regras_no_ar=${impressaoDoTexto(REGRAS_ANTIGAS)}`), 'o comando ler escreve a impressão do que está no ar, para o check comparar');
  const semRelease = firebaseDeMentira({ release: false });
  const sem = [];
  await principal(['ler'], ambienteDe(semRelease), linha => sem.push(linha), () => {});
  assert.ok(sem.includes('regras_no_ar=nenhuma'), 'sem regra no ar, "nenhuma"');
}

async function semReleaseCriaOPrimeiro() {
  const firebase = firebaseDeMentira({ release: false });
  const resultado = await sincronizar(ambienteDe(firebase));
  assert.strictEqual(resultado.publicou, true);
  assert.deepStrictEqual(metodosEscritos(firebase.estado), [`POST projects/${PROJETO}/rulesets`, `PATCH projects/${PROJETO}/releases/cloud.firestore`, `POST projects/${PROJETO}/releases`]);
}

async function recusasDoGoogleFalhamSemPublicarMeio() {
  const chave = (metodo, caminho) => `${metodo} /v1/projects/${PROJETO}/${caminho}`;
  await recusa(sincronizar(ambienteDe(firebaseDeMentira({ falha: { 'POST /token': [401, { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' }] } }))), /recusou a conta de serviço \(401: Invalid JWT Signature\.\)/);
  await recusa(sincronizar(ambienteDe(firebaseDeMentira({ falha: { [chave('GET', 'releases/cloud.firestore')]: [403, { error: { message: 'permissão negada' } }] } }))), /não li o release das regras \(403: permissão negada\)/);
  await recusa(sincronizar(ambienteDe(firebaseDeMentira({ falha: { [chave('POST', 'rulesets')]: [400, { error: { message: 'erro de sintaxe na linha 3' } }] } }))), /recusou o ruleset \(400: erro de sintaxe na linha 3\)/);
  await recusa(sincronizar(ambienteDe(firebaseDeMentira({ falha: { [chave('GET', 'rulesets/N')]: [500, { error: { message: 'erro do Google' } }] } }))), /não li o ruleset projects\/.*\/rulesets\/1 \(500: erro do Google\)/);
  await recusa(sincronizar(ambienteDe(firebaseDeMentira({ release: false, falha: { [chave('POST', 'releases')]: [403, { error: { message: 'sem permissão para criar o release' } }] } }))), /recusou publicar o ruleset .*\(403: sem permissão para criar o release\)/);
  const semTrocar = firebaseDeMentira({ falha: { [chave('PATCH', 'releases/cloud.firestore')]: [403, { error: { message: 'sem permissão de release' } }] } });
  await recusa(sincronizar(ambienteDe(semTrocar)), /recusou publicar o ruleset .*\(403: sem permissão de release\)/);
  assert.strictEqual(semTrocar.estado.noAr, REGRAS_ANTIGAS, 'recusado o release, o que estava no ar continua no ar');
  const teimoso = firebaseDeMentira();
  const original = teimoso.fetch;
  teimoso.fetch = async (url, opcoes) => {
    const resposta = await original(url, opcoes);
    if (opcoes?.method === 'PATCH') teimoso.estado.noAr = REGRAS_ANTIGAS;
    return resposta;
  };
  await recusa(sincronizar(ambienteDe(teimoso)), /ao reler o que está no ar não é o texto da main/);
}

function contasQueNaoValem() {
  assert.throws(() => lerConta('isto não é json {'), /não é um JSON/);
  assert.throws(() => lerConta(JSON.stringify({ project_id: PROJETO, client_email: EMAIL })), /não tem private_key/);
  assert.throws(() => lerConta(contaEmJson({ client_email: '' })), /não tem client_email/, 'campo vazio vale como campo que falta');
  assert.throws(() => lerConta(contaEmJson({ project_id: 'outro-projeto' })), /é do projeto "outro-projeto"/);
  assert.throws(() => lerConta(contaEmJson({ token_uri: 'https://exemplo.invalido/token' })), /aponta o token para/);
  assert.strictEqual(lerConta(contaEmJson()).client_email, EMAIL);
}

async function oSegredoNuncaApareceNaSaida() {
  const saidas = [];
  const firebase = firebaseDeMentira({ falha: { [`POST /v1/projects/${PROJETO}/rulesets`]: [400, { error: { message: 'erro de sintaxe' } }] } });
  const erro = await principal(['publicar'], ambienteDe(firebase), linha => saidas.push(linha)).then(() => null, falha => falha);
  const todas = [...saidas, erro.message, JSON.stringify(firebase.estado.chamadas.filter(chamada => chamada.url.startsWith(`https://firebaserules`)).map(chamada => chamada.corpo))].join('\n');
  const miolo = privateKey.split('\n')[2];
  for (const segredo of [miolo, ACESSO, EMAIL]) assert.ok(!todas.includes(segredo), 'nem a chave, nem o token, nem o e-mail da conta saem em log, erro ou corpo enviado à API de regras');
  await recusa(principal(['publicar'], { ...ambienteDe(firebaseDeMentira()), conta: '' }, () => {}), /falta o segredo FIREBASE_SERVICE_ACCOUNT/);
  await recusa(principal(['apagar'], ambienteDe(firebaseDeMentira()), () => {}), /uso:/);
}

function oProjetoEOArquivoSaoOsDaMain() {
  const nuvem = fs.readFileSync(path.join(RAIZ, 'lib', 'nuvem-do-firestore.js'), 'utf8');
  assert.strictEqual(/const PROJETO = '([^']+)'/.exec(nuvem)[1], PROJETO, 'o projeto que o script publica é o que a extensão lê');
  assert.match(REGRAS_DA_MAIN, /match \/usuarios\/\{userId\}/);
  assert.strictEqual(normalizar('a  \r\nb\n\n\n'), 'a\nb\n');
}

(async () => {
  await regrasDiferentesSaoPublicadasEReleidas();
  await regrasIguaisNaoPublicamNada();
  await soLerNuncaEscreve();
  await semReleaseCriaOPrimeiro();
  await recusasDoGoogleFalhamSemPublicarMeio();
  contasQueNaoValem();
  await oSegredoNuncaApareceNaSaida();
  oProjetoEOArquivoSaoOsDaMain();
  console.log('regras-do-firestore (publicar): ok');
})().catch(erro => {
  console.error(erro);
  process.exit(1);
});
