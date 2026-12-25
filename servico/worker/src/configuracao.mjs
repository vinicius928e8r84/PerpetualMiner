import { emNanos } from './custo.mjs';

const ehTeto = valor => Number.isSafeInteger(valor) && valor > 0;
const ehPlano = plano => ehTeto(plano?.cartoes) && ehTeto(plano?.tentativas) && typeof plano.pago === 'boolean' && (plano.dolares === undefined || ehTeto(emNanos(plano.dolares)));
const comNanos = ([nome, { dolares, ...plano }]) => [nome, dolares === undefined ? plano : { ...plano, nanos: emNanos(dolares) }];

export function lerOsPlanos(bruto) {
  try {
    const planos = new Map(Object.entries(JSON.parse(bruto)));
    return planos.size > 0 && [...planos.values()].every(ehPlano) ? new Map([...planos].map(comNanos)) : null;
  } catch {
    return null;
  }
}

export function lerAsBuscas(bruto) {
  try {
    const { teto, sinais } = JSON.parse(bruto);
    return ehTeto(teto) && sinais.every(ehTeto) ? { teto, sinais } : null;
  } catch {
    return null;
  }
}

export function lerOTeto(bruto) {
  const nanos = emNanos(Number(bruto));
  return ehTeto(nanos) ? nanos : null;
}
