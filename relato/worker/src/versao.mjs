const COMMIT_INTEIRO = /^[0-9a-f]{40}$/;

const commitDoDeploy = env => (COMMIT_INTEIRO.test(env.COMMIT ?? '') ? env.COMMIT : null);

export const pedeAVersao = requisicao => new URL(requisicao.url).pathname === '/versao';

export function responderVersao(requisicao, env) {
  if (requisicao.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
  return Response.json({ commit: commitDoDeploy(env) }, { headers: { 'Cache-Control': 'no-store' } });
}
