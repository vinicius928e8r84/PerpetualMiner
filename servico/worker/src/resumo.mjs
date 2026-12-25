const codificar = texto => new TextEncoder().encode(texto);
const emHexadecimal = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');

async function resumir(texto, segredo) {
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return emHexadecimal(new Uint8Array(await crypto.subtle.sign('HMAC', chave, codificar(texto))));
}

export const resumoDaPessoa = (uid, segredo) => resumir(`conta:${uid}`, segredo);
export const resumoDaRede = (rede, segredo) => resumir(`rede:${rede}`, segredo);
export const resumoDaCredencial = (credencial, segredo) => resumir(`credencial:${credencial}`, segredo);
export const resumoDoPedido = ({ correcao, ...doCartao }, segredo) => resumir(`pedido:${JSON.stringify(doCartao)}`, segredo);
