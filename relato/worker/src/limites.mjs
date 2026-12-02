const HORA = 3600;
const DIA = 86400;

export const LIMITES = Object.freeze({
  instalacaoPorHora: Object.freeze({ limite: 5, janela: HORA }),
  instalacaoPorDia: Object.freeze({ limite: 20, janela: DIA }),
  redePorHora: Object.freeze({ limite: 10, janela: HORA }),
  totalPorHora: Object.freeze({ limite: 20, janela: HORA }),
});

const emHexadecimal = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
const codificar = texto => new TextEncoder().encode(texto);

async function impressaoDaRede(ip, segredo) {
  if (!segredo) throw new Error('falta o segredo SEGREDO_DO_IP');
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const resumo = new Uint8Array(await crypto.subtle.sign('HMAC', chave, codificar(`rede:${ip}`)));
  return emHexadecimal(resumo.slice(0, 12));
}

export async function regrasDe({ instalacao, ip }, segredo) {
  const rede = await impressaoDaRede(ip || 'desconhecida', segredo);
  return [
    { chave: `instalacao-hora:${instalacao}`, ...LIMITES.instalacaoPorHora },
    { chave: `instalacao-dia:${instalacao}`, ...LIMITES.instalacaoPorDia },
    { chave: `rede-hora:${rede}`, ...LIMITES.redePorHora },
    { chave: 'total-hora', ...LIMITES.totalPorHora },
  ];
}

export function criarLimites(estado, segredoDoIp) {
  async function consumir(quem) {
    const { permitido, tentarDepoisDe } = await estado.consumir(await regrasDe(quem, segredoDoIp));
    return permitido ? null : tentarDepoisDe;
  }
  return { consumir };
}
