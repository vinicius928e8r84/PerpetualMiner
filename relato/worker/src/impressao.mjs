const normalizar = descricao => descricao.toLowerCase().replace(/\s+/g, ' ').trim();

const emHexadecimal = resumo => [...resumo].map(byte => byte.toString(16).padStart(2, '0')).join('');

async function sha256(partes) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.map(parte => parte ?? '').join('\u0000'))));
}

export const semDescricaoNemCodigo = ({ publico }, descricao) => descricao === '' && !publico.codigo;

export async function quemE(instalacao) {
  return emHexadecimal((await sha256(['instalacao', instalacao])).slice(0, 12));
}

export async function impressaoDaPessoa(impressao, quem) {
  return emHexadecimal(await sha256(['pessoa', impressao, quem]));
}

const primeiroErroLigado = erros => erros?.find(erro => erro.fundo === false);

export async function impressaoDe(relato, descricao, quem) {
  const { publico } = relato;
  const primeiroErro = primeiroErroLigado(publico.erros);
  const dono = semDescricaoNemCodigo(relato, descricao) && !primeiroErro ? quem : null;
  const partes = [publico.versao, publico.tela, publico.codigo, primeiroErro ? `${primeiroErro.arquivo}:${primeiroErro.linha}` : '', normalizar(descricao), dono];
  return emHexadecimal(await sha256(partes));
}
