const HORA = 3600;
const DIA = 86400;

export const LIMITES = Object.freeze({
  instalacaoPorHora: Object.freeze({ limite: 5, janela: HORA }),
  instalacaoPorDia: Object.freeze({ limite: 20, janela: DIA }),
  redePorHora: Object.freeze({ limite: 10, janela: HORA }),
  totalPorHora: Object.freeze({ limite: 20, janela: HORA }),
});

async function impressaoDaRede(ip) {
  const bytes = new TextEncoder().encode(`rede:${ip}`);
  const resumo = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return [...resumo.slice(0, 12)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function regrasDe({ instalacao, ip }) {
  const rede = await impressaoDaRede(ip || 'desconhecida');
  return [
    { chave: `instalacao-hora:${instalacao}`, ...LIMITES.instalacaoPorHora },
    { chave: `instalacao-dia:${instalacao}`, ...LIMITES.instalacaoPorDia },
    { chave: `rede-hora:${rede}`, ...LIMITES.redePorHora },
    { chave: 'total-hora', ...LIMITES.totalPorHora },
  ];
}

export function criarLimites(estado) {
  async function consumir(quem) {
    const { permitido, tentarDepoisDe } = await estado.consumir(await regrasDe(quem));
    return permitido ? null : tentarDepoisDe;
  }
  return { consumir };
}
