export const CAMINHO_DA_VERSAO = '/versao';

export function responderVersao(requisicao, env) {
  if (new URL(requisicao.url).pathname !== CAMINHO_DA_VERSAO) return null;
  if (requisicao.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  const commit = typeof env.COMMIT === 'string' && /^[0-9a-f]{40}$/.test(env.COMMIT) ? env.COMMIT : null;
  return new Response(JSON.stringify({ commit }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
