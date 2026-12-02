const normalizar = descricao => descricao.toLowerCase().replace(/\s+/g, ' ').trim();

export async function impressaoDe({ publico }, descricao) {
  const primeiroErro = publico.erros?.[0];
  const partes = [publico.versao, publico.tela, publico.codigo, primeiroErro ? `${primeiroErro.arquivo}:${primeiroErro.linha}` : '', normalizar(descricao)];
  const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.map(parte => parte ?? '').join('\u0000'))));
  return [...resumo].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
