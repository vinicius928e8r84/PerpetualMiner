export const MODELO_DO_TEXTO = 'gpt-6-luna';
export const TETO_DA_SAIDA = 2000;

const NANOS_POR_DOLAR = 1e9;
const NANOS_POR_TOKEN = Object.freeze({ entrada: 100, doCache: 10, gravadoNoCache: 125, saida: 500 });
const TOKENS_DO_ENVELOPE = 100;

const bytes = texto => new TextEncoder().encode(texto).length;
const ehContagem = valor => Number.isSafeInteger(valor) && valor >= 0;

export const emNanos = dolares => Math.floor(dolares * NANOS_POR_DOLAR);

export function custoMaximo({ instrucao, mensagem }) {
  const entrada = bytes(instrucao) + bytes(mensagem) + TOKENS_DO_ENVELOPE;
  return (entrada * NANOS_POR_TOKEN.gravadoNoCache) + (TETO_DA_SAIDA * NANOS_POR_TOKEN.saida);
}

function tokensDaEntrada(total, detalhe) {
  const doCache = detalhe?.cached_tokens ?? 0;
  const gravadoNoCache = detalhe?.cache_write_tokens ?? total - doCache;
  return { entrada: total - doCache - gravadoNoCache, doCache, gravadoNoCache };
}

const tokensDoUso = uso => ({ ...tokensDaEntrada(uso?.input_tokens, uso?.input_tokens_details), saida: uso?.output_tokens });

export function custoDoUso(uso) {
  const tokens = tokensDoUso(uso);
  if (!Object.values(tokens).every(ehContagem)) return null;
  return Object.entries(tokens).reduce((soma, [tipo, quantos]) => soma + (quantos * NANOS_POR_TOKEN[tipo]), 0);
}
