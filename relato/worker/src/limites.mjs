const HORA = 3600;
const DIA = 86400;

export const LIMITES = Object.freeze({
  instalacaoPorHora: Object.freeze({ limite: 5, janela: HORA }),
  instalacaoPorDia: Object.freeze({ limite: 20, janela: DIA }),
  redePorHora: Object.freeze({ limite: 10, janela: HORA }),
  totalPorHora: Object.freeze({ limite: 20, janela: HORA }),
});

// Uma repetição (o relato vira comentário numa issue que já existe) não abre issue nem gasta os tetos acima; tem estes, só dela.
// Cada uma custa dois comentários no GitHub, por isso o teto é mais folgado que o de issue nova, mas não é aberto.
export const LIMITES_DA_REPETICAO = Object.freeze({
  instalacaoPorHora: Object.freeze({ limite: 20, janela: HORA }),
  redePorHora: Object.freeze({ limite: 40, janela: HORA }),
  totalPorHora: Object.freeze({ limite: 60, janela: HORA }),
});

const emHexadecimal = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
const codificar = texto => new TextEncoder().encode(texto);

async function impressaoDaRede(ip, segredo) {
  if (!segredo) throw new Error('falta o segredo SEGREDO_DO_IP');
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const resumo = new Uint8Array(await crypto.subtle.sign('HMAC', chave, codificar(`rede:${ip}`)));
  return emHexadecimal(resumo.slice(0, 12));
}

const regrasDeUmRelatoNovo = (instalacao, rede) => [
  { chave: `instalacao-hora:${instalacao}`, ...LIMITES.instalacaoPorHora },
  { chave: `instalacao-dia:${instalacao}`, ...LIMITES.instalacaoPorDia },
  { chave: `rede-hora:${rede}`, ...LIMITES.redePorHora },
  { chave: 'total-hora', ...LIMITES.totalPorHora },
];

const regrasDeUmaRepeticao = (instalacao, rede) => [
  { chave: `repeticao-instalacao-hora:${instalacao}`, ...LIMITES_DA_REPETICAO.instalacaoPorHora },
  { chave: `repeticao-rede-hora:${rede}`, ...LIMITES_DA_REPETICAO.redePorHora },
  { chave: 'repeticao-total-hora', ...LIMITES_DA_REPETICAO.totalPorHora },
];

export async function regrasDe({ instalacao, ip }, segredo, repeticao = false) {
  const rede = await impressaoDaRede(ip || 'desconhecida', segredo);
  return repeticao ? regrasDeUmaRepeticao(instalacao, rede) : regrasDeUmRelatoNovo(instalacao, rede);
}

export function criarLimites(estado, segredoDoIp) {
  async function consumir(quem, { repeticao = false } = {}) {
    const { permitido, tentarDepoisDe } = await estado.consumir(await regrasDe(quem, segredoDoIp, repeticao));
    return permitido ? null : tentarDepoisDe;
  }
  return { consumir };
}
