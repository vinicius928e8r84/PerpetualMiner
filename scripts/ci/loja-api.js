'use strict';

const { compararVersoes } = require('./loja-decisao.js');

const SEGREDOS = ['EXTENSION_ID', 'PUBLISHER_ID', 'CLIENT_ID', 'CLIENT_SECRET', 'REFRESH_TOKEN'].map(nome => `CWS_${nome}`);
const ENDERECO_DO_OAUTH = 'https://oauth2.googleapis.com/token';
const RAIZ_DA_API = 'https://chromewebstore.googleapis.com';
const ESTADOS_ACEITOS_NO_PUBLISH = ['PENDING_REVIEW', 'STAGED', 'PUBLISHED', 'PUBLISHED_TO_TESTERS'];
const ESTADOS_QUE_ESPERAM_A_LOJA = ['PENDING_REVIEW', 'STAGED'];
const TENTATIVAS_DO_ENVIO = 30;
const SEGUNDOS_ENTRE_TENTATIVAS = 10;

const segredosQueFaltam = env => SEGREDOS.filter(nome => !(env[nome] || '').trim());

function corpoDoErro(texto) {
  try {
    return JSON.stringify(JSON.parse(texto));
  } catch {
    return texto.slice(0, 500);
  }
}

async function lerResposta(resposta, oQueFazia) {
  const texto = await resposta.text();
  if (!resposta.ok) throw new Error(`${oQueFazia}: a Chrome Web Store respondeu ${resposta.status}: ${corpoDoErro(texto)}`);
  return texto ? JSON.parse(texto) : {};
}

const maiorVersaoDosCanais = (canais = []) => canais.map(canal => canal.crxVersion).filter(Boolean).reduce((maior, versao) => (!maior || compararVersoes(versao, maior) > 0 ? versao : maior), null);

async function obterToken(env, buscar) {
  const corpo = new URLSearchParams({
    client_id: env.CWS_CLIENT_ID,
    client_secret: env.CWS_CLIENT_SECRET,
    refresh_token: env.CWS_REFRESH_TOKEN,
    grant_type: 'refresh_token',
  });
  const resposta = await buscar(ENDERECO_DO_OAUTH, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo });
  const { access_token: token } = await lerResposta(resposta, 'pedido do token de acesso do Google (confira CWS_CLIENT_ID, CWS_CLIENT_SECRET e CWS_REFRESH_TOKEN)');
  if (!token) throw new Error('o Google não devolveu um token de acesso');
  return token;
}

function criarCliente({ env, buscar = globalThis.fetch, dormir = segundos => new Promise(resolver => setTimeout(resolver, segundos * 1000)) }) {
  const item = `publishers/${env.CWS_PUBLISHER_ID}/items/${env.CWS_EXTENSION_ID}`;
  let token = null;

  async function chamar(url, oQueFaz, opcoes = {}) {
    token ??= await obterToken(env, buscar);
    const resposta = await buscar(url, { method: 'POST', ...opcoes, headers: { Authorization: `Bearer ${token}` } });
    return lerResposta(resposta, oQueFaz);
  }

  const situacao = () => chamar(`${RAIZ_DA_API}/v2/${item}:fetchStatus`, 'consulta do estado do item', { method: 'GET' });

  async function esperarOEnvio(inicial) {
    let estado = inicial;
    for (let i = 0; estado === 'IN_PROGRESS' && i < TENTATIVAS_DO_ENVIO; i++) {
      await dormir(SEGUNDOS_ENTRE_TENTATIVAS);
      estado = (await situacao()).lastAsyncUploadState;
    }
    return estado;
  }

  return {
    async estado() {
      const { submittedItemRevisionStatus: submetida, publishedItemRevisionStatus: publicada } = await situacao();
      return {
        emRevisao: ESTADOS_QUE_ESPERAM_A_LOJA.includes(submetida?.state),
        versaoPublicada: maiorVersaoDosCanais(publicada?.distributionChannels),
        versaoSubmetida: maiorVersaoDosCanais(submetida?.distributionChannels),
      };
    },
    async enviar(bytesDoZip) {
      const resposta = await chamar(`${RAIZ_DA_API}/upload/v2/${item}:upload`, 'envio do pacote', { body: bytesDoZip });
      const final = await esperarOEnvio(resposta.uploadState);
      if (final !== 'SUCCEEDED') throw new Error(`o envio do pacote à loja terminou em ${final}`);
    },
    async publicar() {
      const { state } = await chamar(`${RAIZ_DA_API}/v2/${item}:publish`, 'pedido de publicação');
      if (!ESTADOS_ACEITOS_NO_PUBLISH.includes(state)) throw new Error(`o pedido de publicação terminou em ${state}`);
      return state;
    },
  };
}

module.exports = { SEGREDOS, segredosQueFaltam, criarCliente };
