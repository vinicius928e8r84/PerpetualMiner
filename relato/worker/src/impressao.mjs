const normalizar = descricao => descricao.toLowerCase().replace(/\s+/g, ' ').trim();

const emHexadecimal = resumo => [...resumo].map(byte => byte.toString(16).padStart(2, '0')).join('');

async function sha256(partes) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(partes.map(parte => parte ?? '').join('\u0000'))));
}

// Sem descrição e sem código da Voz, o relato não diz qual problema a pessoa quis relatar: o erro capturado pode ser só o de fundo da tela.
export const semDescricaoNemCodigo = ({ publico }, descricao) => descricao === '' && !publico.codigo;

// A instalação é um UUID aleatório: o resumo SHA-256 não volta a ele e não precisa de segredo (o IP, que se adivinha, precisa: limites.mjs).
export async function quemE(instalacao) {
  return emHexadecimal((await sha256(['instalacao', instalacao])).slice(0, 12));
}

// Sem erro também, nada separa este relato dos de outras pessoas na mesma tela: a impressão passa a ser só desta instalação.
export async function impressaoDe(relato, descricao, quem) {
  const { publico } = relato;
  const primeiroErro = publico.erros?.[0];
  const dono = semDescricaoNemCodigo(relato, descricao) && !primeiroErro ? quem : null;
  const partes = [publico.versao, publico.tela, publico.codigo, primeiroErro ? `${primeiroErro.arquivo}:${primeiroErro.linha}` : '', normalizar(descricao), dono];
  return emHexadecimal(await sha256(partes));
}
