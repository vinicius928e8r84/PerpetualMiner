import { resumoDaCredencial, resumoDaPessoa } from './resumo.mjs';

const PREFIXO = 'pm_';
const FORMATO = /^pm_[0-9a-f]{64}$/;

export const portadorDe = requisicao => /^Bearer (\S+)$/.exec(requisicao.headers.get('authorization') ?? '')?.[1] ?? null;

const novaCredencial = () => PREFIXO + [...crypto.getRandomValues(new Uint8Array(32))].map(byte => byte.toString(16).padStart(2, '0')).join('');

export function conferirPelaCredencial({ contador, segredo, planoDe }) {
  return async requisicao => {
    const portador = portadorDe(requisicao);
    if (!FORMATO.test(portador ?? '')) return null;
    const achada = await contador.lerCredencial({ resumo: await resumoDaCredencial(portador, segredo) });
    return achada ? { uid: achada.pessoa, plano: await planoDe(achada.pessoa) } : null;
  };
}

async function daConta(portador, d) {
  const uid = portador ? await d.conferirConta(portador) : null;
  return uid ? resumoDaPessoa(uid, d.segredoDaPessoa) : null;
}

export async function criarACredencial(requisicao, d) {
  const pessoa = await daConta(portadorDe(requisicao), d);
  if (!pessoa) return null;
  const credencial = novaCredencial();
  await d.contador.guardarCredencial({ pessoa, resumo: await resumoDaCredencial(credencial, d.segredoDaPessoa) });
  return credencial;
}

export async function revogar(requisicao, d) {
  const portador = portadorDe(requisicao);
  if (FORMATO.test(portador ?? '')) {
    await d.contador.revogarCredencial({ resumo: await resumoDaCredencial(portador, d.segredoDaPessoa) });
    return true;
  }
  const pessoa = await daConta(portador, d);
  if (pessoa) await d.contador.revogarCredenciais({ pessoa });
  return pessoa !== null;
}
