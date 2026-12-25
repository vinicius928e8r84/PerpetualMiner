import { contadorRemoto } from './contador-do-servico.mjs';
import { emNanos } from './custo.mjs';
import { criarAOpenAI } from './openai.mjs';

const PRAZO_DA_OPENAI_EM_MS = 30_000;

const ehTeto = valor => Number.isSafeInteger(valor) && valor > 0;
const ehPlano = plano => ehTeto(plano?.cartoes) && ehTeto(plano?.tentativas);

function lerOsPlanos(bruto) {
  try {
    const planos = new Map(Object.entries(JSON.parse(bruto)));
    return planos.size > 0 && [...planos.values()].every(ehPlano) ? planos : null;
  } catch {
    return null;
  }
}

function lerOTetoGlobal(bruto) {
  const nanos = emNanos(Number(bruto));
  return ehTeto(nanos) ? nanos : null;
}

export function montarDependencias(env, { instrucoes, conferirCredencial, contador = null, buscar = (...pedido) => fetch(...pedido), prazoEmMs = PRAZO_DA_OPENAI_EM_MS, agora = Date.now }) {
  const planos = lerOsPlanos(env.PLANOS);
  const tetoGlobal = lerOTetoGlobal(env.TETO_GLOBAL_EM_DOLARES);
  if (![env.OPENAI_CHAVE, env.SEGREDO_DA_PESSOA, conferirCredencial, planos, tetoGlobal].every(Boolean)) return { ligado: false };
  return {
    ligado: true,
    instrucoes,
    conferirCredencial,
    agora,
    planos,
    tetoGlobal,
    segredoDaPessoa: env.SEGREDO_DA_PESSOA,
    contador: contador ?? contadorRemoto(env.CONTADOR),
    openai: criarAOpenAI({ buscar, chave: env.OPENAI_CHAVE, prazoEmMs }),
  };
}
