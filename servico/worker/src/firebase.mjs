const emissorDe = projeto => `https://securetoken.google.com/${projeto}`;
const VALIDADE_DAS_CHAVES_EM_MS = 3_600_000;
const FOLGA_DO_RELOGIO_EM_S = 300;
const ASSINATURA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

const bytesDe = base64url => Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), letra => letra.charCodeAt(0));
const jsonDe = parte => JSON.parse(new TextDecoder().decode(bytesDe(parte)));

function abrir(token) {
  try {
    const [cabecalho, corpo, assinatura, ...sobra] = token.split('.');
    if (sobra.length > 0) return null;
    return { cabecalho: { ...jsonDe(cabecalho) }, dados: { ...jsonDe(corpo) }, assinatura: bytesDe(assinatura), assinado: new TextEncoder().encode(`${cabecalho}.${corpo}`) };
  } catch {
    return null;
  }
}

const ehDesteProjeto = (dados, projeto) => dados.aud === projeto && dados.iss === emissorDe(projeto);
const ehDaContaGoogle = dados => dados.firebase?.sign_in_provider === 'google.com';
const temTexto = valor => typeof valor === 'string' && valor !== '';
const contaGoogleDe = dados => dados.firebase?.identities?.['google.com']?.[0];

function estaNoPrazo({ exp, iat, auth_time: entrada }, segundos) {
  const noPassado = quando => quando <= segundos + FOLGA_DO_RELOGIO_EM_S;
  return [exp > segundos, noPassado(iat), noPassado(entrada)].every(Boolean);
}

const ehDaConta = (dados, projeto, segundos) => [ehDesteProjeto(dados, projeto), estaNoPrazo(dados, segundos), temTexto(dados.sub), ehDaContaGoogle(dados), temTexto(contaGoogleDe(dados))].every(Boolean);

async function pedirJson(buscar, endereco) {
  const resposta = await buscar(endereco);
  if (!resposta.ok) throw new Error(`o Google respondeu ${resposta.status}`);
  return resposta.json();
}

export function criarOVerificadorDoFirebase({ projeto, buscar = (...pedido) => fetch(...pedido), agora = Date.now }) {
  let guardadas = { ate: 0, chaves: [] };

  async function chaveDe(kid) {
    if (agora() >= guardadas.ate) {
      const { jwks_uri: enderecoDasChaves } = await pedirJson(buscar, `${emissorDe(projeto)}/.well-known/openid-configuration`);
      guardadas = { ate: agora() + VALIDADE_DAS_CHAVES_EM_MS, chaves: (await pedirJson(buscar, enderecoDasChaves)).keys };
    }
    return guardadas.chaves.find(chave => chave.kid === kid);
  }

  return async token => {
    const aberto = abrir(token);
    if (aberto?.cabecalho.alg !== 'RS256' || !ehDaConta(aberto.dados, projeto, agora() / 1000)) return null;
    const jwk = await chaveDe(aberto.cabecalho.kid);
    if (!jwk) return null;
    const chave = await crypto.subtle.importKey('jwk', jwk, ASSINATURA, false, ['verify']);
    const confere = await crypto.subtle.verify(ASSINATURA, chave, aberto.assinatura, aberto.assinado);
    return confere ? contaGoogleDe(aberto.dados) : null;
  };
}
