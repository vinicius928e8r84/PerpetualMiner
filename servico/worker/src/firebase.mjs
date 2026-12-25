const ENDERECO_DAS_CHAVES = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const VALIDADE_DAS_CHAVES_EM_MS = 3_600_000;
const FOLGA_DO_RELOGIO_EM_S = 300;
const ASSINATURA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

const bytesDe = base64url => Uint8Array.from(atob(base64url.replace(/-/g, '+').replace(/_/g, '/')), letra => letra.charCodeAt(0));
const jsonDe = parte => JSON.parse(new TextDecoder().decode(bytesDe(parte)));

function abrir(token) {
  try {
    const [cabecalho, corpo, assinatura, ...sobra] = token.split('.');
    if (sobra.length > 0) return null;
    return { cabecalho: jsonDe(cabecalho), dados: jsonDe(corpo), assinatura: bytesDe(assinatura), assinado: new TextEncoder().encode(`${cabecalho}.${corpo}`) };
  } catch {
    return null;
  }
}

// Só conta Google: conta de e-mail e senha ou anônima se cria aos montes.
function ehDaConta(dados, projeto, segundos) {
  const noPassado = quando => quando <= segundos + FOLGA_DO_RELOGIO_EM_S;
  return dados.aud === projeto && dados.iss === `https://securetoken.google.com/${projeto}`
    && dados.exp > segundos && noPassado(dados.iat) && noPassado(dados.auth_time)
    && typeof dados.sub === 'string' && dados.sub !== ''
    && dados.firebase?.sign_in_provider === 'google.com';
}

export function criarOVerificadorDoFirebase({ projeto, buscar = (...pedido) => fetch(...pedido), agora = Date.now }) {
  let guardadas = { ate: 0, chaves: [] };

  async function chaveDe(kid) {
    if (agora() >= guardadas.ate) {
      const resposta = await buscar(ENDERECO_DAS_CHAVES);
      if (!resposta.ok) throw new Error(`as chaves do Google responderam ${resposta.status}`);
      guardadas = { ate: agora() + VALIDADE_DAS_CHAVES_EM_MS, chaves: (await resposta.json()).keys };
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
    return confere ? aberto.dados.sub : null;
  };
}
