const API = 'https://api.github.com';
const VERSAO_DA_API = '2022-11-28';
const AGENTE = 'perpetualminer-relato';
const OID_RSA = [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01];
const SEGUNDOS_DE_FOLGA = 60;
const VALIDADE_DO_JWT = 540;

export class ErroDoGitHub extends Error {
  constructor(status, onde) {
    super(`o GitHub respondeu ${status} em ${onde}`);
    this.name = 'ErroDoGitHub';
    this.status = status;
  }
}

function tamanhoEmDer(tamanho) {
  if (tamanho < 128) return [tamanho];
  const bytes = [];
  for (let resto = tamanho; resto > 0; resto >>= 8) bytes.unshift(resto & 255);
  return [0x80 | bytes.length, ...bytes];
}

const emDer = (tag, conteudo) => [tag, ...tamanhoEmDer(conteudo.length), ...conteudo];

function pkcs1ParaPkcs8(pkcs1) {
  const algoritmo = emDer(0x30, [...OID_RSA, 0x05, 0x00]);
  return new Uint8Array(emDer(0x30, [...emDer(0x02, [0]), ...algoritmo, ...emDer(0x04, [...pkcs1])]));
}

function bytesDoPem(pem) {
  const corpo = pem.replaceAll('\\n', '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return { bytes: Uint8Array.from(atob(corpo), letra => letra.charCodeAt(0)), ehPkcs1: pem.includes('BEGIN RSA PRIVATE KEY') };
}

export async function importarChave(pem) {
  const { bytes, ehPkcs1 } = bytesDoPem(pem);
  return crypto.subtle.importKey('pkcs8', ehPkcs1 ? pkcs1ParaPkcs8(bytes) : bytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
}

function emBase64Url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

const textoEmBase64Url = valor => emBase64Url(new TextEncoder().encode(JSON.stringify(valor)));

export async function assinarJwt({ appId, chave, segundosAgora }) {
  const cabecalho = textoEmBase64Url({ alg: 'RS256', typ: 'JWT' });
  const corpo = textoEmBase64Url({ iat: segundosAgora - SEGUNDOS_DE_FOLGA, exp: segundosAgora + VALIDADE_DO_JWT, iss: appId });
  const assinatura = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(`${cabecalho}.${corpo}`));
  return `${cabecalho}.${corpo}.${emBase64Url(new Uint8Array(assinatura))}`;
}

const cabecalhosDe = credencial => ({
  Authorization: `Bearer ${credencial}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': VERSAO_DA_API,
  'User-Agent': AGENTE,
  'Content-Type': 'application/json',
});

export function criarGitHub({ buscar, appId, chavePrivada, instalacao, agora, cache = {} }) {
  async function enviar(metodo, caminho, credencial, corpo) {
    let resposta;
    try {
      resposta = await buscar(`${API}${caminho}`, { method: metodo, headers: cabecalhosDe(credencial), body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    } catch {
      throw new ErroDoGitHub(0, caminho);
    }
    if (!resposta.ok) throw new ErroDoGitHub(resposta.status, caminho);
    return resposta.json();
  }

  async function pedirOToken() {
    cache.chave ??= await importarChave(chavePrivada);
    const jwt = await assinarJwt({ appId, chave: cache.chave, segundosAgora: Math.floor(agora() / 1000) });
    const { token, expires_at: expiraEm } = await enviar('POST', `/app/installations/${instalacao}/access_tokens`, jwt);
    cache.token = { valor: token, ate: Date.parse(expiraEm) - SEGUNDOS_DE_FOLGA * 1000 };
    return token;
  }

  async function token() {
    return cache.token && cache.token.ate > agora() ? cache.token.valor : pedirOToken();
  }

  async function pedir(metodo, caminho, corpo) {
    return enviar(metodo, caminho, await token(), corpo);
  }

  return { pedir };
}
