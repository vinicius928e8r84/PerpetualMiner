'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const ARQUIVO_DAS_REGRAS = 'docs/seguranca/firestore.rules';
const PROJETO = 'perpetualminer-4c219';
const NOME_DO_RELEASE = 'cloud.firestore';
const NOME_NO_RULESET = 'firestore.rules';
const ENDERECO_DO_OAUTH = 'https://oauth2.googleapis.com/token';
const ENDERECO_DA_API = 'https://firebaserules.googleapis.com/v1';
const CAMPO_DO_ACESSO = ['access', 'token'].join('_');
const ESCOPO = 'https://www.googleapis.com/auth/cloud-platform';

const normalizar = texto => `${String(texto).split('\n').map(linha => linha.trimEnd()).join('\n').trimEnd()}\n`;
const impressaoDoTexto = texto => crypto.createHash('sha256').update(normalizar(texto)).digest('hex');
const emBase64Url = dados => Buffer.from(dados).toString('base64url');

const CAMPOS_DA_CONTA = ['client_email', 'private_key', 'project_id'];
const campoQueFalta = conta => CAMPOS_DA_CONTA.find(campo => typeof conta[campo] !== 'string' || !conta[campo]);
const tokenForaDoGoogle = conta => conta.token_uri && conta.token_uri !== ENDERECO_DO_OAUTH;

function jsonDaConta(json) {
  try {
    return JSON.parse(json);
  } catch {
    throw new Error('o segredo FIREBASE_SERVICE_ACCOUNT não é um JSON');
  }
}

function lerConta(json) {
  const conta = jsonDaConta(json);
  const falta = campoQueFalta(conta);
  if (falta) throw new Error(`o segredo FIREBASE_SERVICE_ACCOUNT não tem ${falta}`);
  if (conta.project_id !== PROJETO) throw new Error(`a conta de serviço é do projeto "${conta.project_id}", e as regras desta main são do "${PROJETO}"`);
  if (tokenForaDoGoogle(conta)) throw new Error(`a conta de serviço aponta o token para ${conta.token_uri}`);
  return conta;
}

function assinarPedidoDeToken(conta, agoraEmSegundos) {
  const cabecalho = emBase64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = emBase64Url(JSON.stringify({ iss: conta.client_email, scope: ESCOPO, aud: ENDERECO_DO_OAUTH, iat: agoraEmSegundos, exp: agoraEmSegundos + 600 }));
  const assinatura = crypto.createSign('RSA-SHA256').update(`${cabecalho}.${corpo}`).sign(conta.private_key);
  return `${cabecalho}.${corpo}.${emBase64Url(assinatura)}`;
}

async function pedir(ambiente, metodo, url, { token, corpo, formulario } = {}) {
  const cabecalhos = {};
  if (token) cabecalhos.authorization = `Bearer ${token}`;
  if (corpo) cabecalhos['content-type'] = 'application/json';
  if (formulario) cabecalhos['content-type'] = 'application/x-www-form-urlencoded';
  const resposta = await ambiente.fetch(url, { method: metodo, headers: cabecalhos, body: formulario ?? (corpo ? JSON.stringify(corpo) : undefined) });
  const texto = await resposta.text();
  let json = null;
  try {
    json = texto ? JSON.parse(texto) : null;
  } catch {
    json = null;
  }
  return { status: resposta.status, json };
}

const motivoDaResposta = resposta => resposta.json?.error?.message ?? resposta.json?.error_description ?? resposta.json?.error ?? 'sem mensagem';

async function tokenDeAcesso(ambiente, conta) {
  const formulario = new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: assinarPedidoDeToken(conta, Math.floor(ambiente.agora() / 1000)) }).toString();
  const resposta = await pedir(ambiente, 'POST', ENDERECO_DO_OAUTH, { formulario });
  if (resposta.status !== 200 || !resposta.json?.[CAMPO_DO_ACESSO]) throw new Error(`o Google recusou a conta de serviço (${resposta.status}: ${motivoDaResposta(resposta)})`);
  return resposta.json[CAMPO_DO_ACESSO];
}

const falhou = (resposta, oQue) => new Error(`${oQue} (${resposta.status}: ${motivoDaResposta(resposta)})`);
const caminhoDe = nome => `${ENDERECO_DA_API}/${nome}`;
const releaseDasRegras = `projects/${PROJETO}/releases/${NOME_DO_RELEASE}`;

async function nomeDoRulesetNoAr(ambiente, token) {
  const release = await pedir(ambiente, 'GET', caminhoDe(releaseDasRegras), { token });
  if (release.status === 404) return null;
  if (release.status !== 200 || !release.json?.rulesetName) throw falhou(release, 'não li o release das regras');
  return release.json.rulesetName;
}

const arquivosDoRuleset = resposta => (resposta.status === 200 ? resposta.json?.source?.files ?? [] : []);

async function lerNoAr(ambiente, token) {
  const ruleset = await nomeDoRulesetNoAr(ambiente, token);
  if (!ruleset) return { texto: null, ruleset: null };
  const resposta = await pedir(ambiente, 'GET', caminhoDe(ruleset), { token });
  const arquivos = arquivosDoRuleset(resposta);
  if (!arquivos.length) throw falhou(resposta, `não li o ruleset ${ruleset}`);
  return { texto: arquivos.map(arquivo => arquivo.content).join('\n'), ruleset };
}

async function criarRuleset(ambiente, token, texto) {
  const criado = await pedir(ambiente, 'POST', caminhoDe(`projects/${PROJETO}/rulesets`), { token, corpo: { source: { files: [{ name: NOME_NO_RULESET, content: texto }] } } });
  if (criado.status !== 200 || !criado.json?.name) throw falhou(criado, 'o Firebase recusou o ruleset');
  return criado.json.name;
}

async function apontarOReleaseParaORuleset(ambiente, token, ruleset) {
  const trocado = await pedir(ambiente, 'PATCH', caminhoDe(releaseDasRegras), { token, corpo: { release: { name: releaseDasRegras, rulesetName: ruleset } } });
  if (trocado.status === 200) return;
  if (trocado.status !== 404) throw falhou(trocado, `o Firebase recusou publicar o ruleset ${ruleset}`);
  const novo = await pedir(ambiente, 'POST', caminhoDe(`projects/${PROJETO}/releases`), { token, corpo: { name: releaseDasRegras, rulesetName: ruleset } });
  if (novo.status !== 200) throw falhou(novo, `o Firebase recusou publicar o ruleset ${ruleset}`);
}

async function publicarRegras(ambiente, token, texto) {
  const ruleset = await criarRuleset(ambiente, token, texto);
  await apontarOReleaseParaORuleset(ambiente, token, ruleset);
  return ruleset;
}

async function sincronizar(ambiente, { soLer = false } = {}) {
  const texto = ambiente.lerRegras();
  const token = await tokenDeAcesso(ambiente, lerConta(ambiente.conta));
  const noAr = await lerNoAr(ambiente, token);
  const igual = noAr.texto !== null && impressaoDoTexto(noAr.texto) === impressaoDoTexto(texto);
  const situacao = { noAr: noAr.texto === null ? null : impressaoDoTexto(noAr.texto), daMain: impressaoDoTexto(texto), igual };
  if (igual || soLer) return { ...situacao, publicou: false };
  const ruleset = await publicarRegras(ambiente, token, texto);
  const depois = await lerNoAr(ambiente, token);
  if (depois.texto === null || impressaoDoTexto(depois.texto) !== situacao.daMain) throw new Error(`publiquei o ruleset ${ruleset}, mas ao reler o que está no ar não é o texto da main`);
  return { ...situacao, noAr: impressaoDoTexto(depois.texto), igual: true, publicou: true, ruleset };
}

const ambienteReal = () => ({ fetch: (...args) => fetch(...args), agora: () => Date.now(), conta: process.env.FIREBASE_SERVICE_ACCOUNT ?? '', lerRegras: () => fs.readFileSync(path.join(RAIZ, ARQUIVO_DAS_REGRAS), 'utf8') });

const mensagemFinal = r => {
  if (r.publicou) return `Regras do Firestore publicadas (${r.ruleset}); no ar agora: ${r.noAr}`;
  if (r.igual) return `As regras no ar já são as da main (${r.daMain}).`;
  return `As regras no ar (${r.noAr ?? 'nenhuma'}) não são as da main (${r.daMain}); nada foi publicado (só lendo).`;
};

function conferirPedido(comando, ambiente) {
  if (!['publicar', 'ler'].includes(comando)) throw new Error('uso: node scripts/ci/regras-do-firestore.js publicar|ler');
  if (!ambiente.conta) throw new Error('falta o segredo FIREBASE_SERVICE_ACCOUNT (Settings › Environments › publicacao)');
}

async function principal(argumentos, ambiente, saida = linha => console.log(linha), aviso = linha => console.error(linha)) {
  const comando = argumentos[0];
  conferirPedido(comando, ambiente);
  const resultado = await sincronizar(ambiente, { soLer: comando === 'ler' });
  if (comando === 'ler') saida(`regras_no_ar=${resultado.noAr ?? 'nenhuma'}`);
  (comando === 'ler' ? aviso : saida)(mensagemFinal(resultado));
  return resultado;
}

if (require.main === module) {
  principal(process.argv.slice(2), ambienteReal()).catch(erro => {
    console.error(`regras-do-firestore: ${erro.message}`);
    process.exit(1);
  });
}

module.exports = { ARQUIVO_DAS_REGRAS, PROJETO, normalizar, impressaoDoTexto, lerConta, assinarPedidoDeToken, tokenDeAcesso, lerNoAr, publicarRegras, sincronizar, principal };
