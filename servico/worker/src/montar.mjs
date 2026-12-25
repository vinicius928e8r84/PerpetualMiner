import { criarABuscaDeFoto } from './busca-de-foto.mjs';
import { lerAsBuscas, lerOsPlanos, lerOTeto } from './configuracao.mjs';
import { contadorRemoto } from './contador-do-servico.mjs';
import { conferirPelaCredencial } from './credencial.mjs';
import { criarAFal } from './fal.mjs';
import { criarAOpenAI } from './openai.mjs';

const PRAZO_DO_FORNECEDOR_EM_MS = 30_000;

const lerOsTetos = env => ({
  teste: lerOTeto(env.TETO_DO_TESTE_EM_DOLARES),
  pagantes: lerOTeto(env.TETO_DOS_PAGANTES_EM_DOLARES),
  rede: lerOTeto(env.TETO_POR_REDE_EM_DOLARES),
});

const temComoConferir = ({ conferirCredencial, conferirConta, planoDe }) => Boolean(conferirCredencial ?? (conferirConta && planoDe));

const aFalOuNada = (chave, buscar, prazoEmMs) => (chave ? criarAFal({ buscar, chave, prazoEmMs }) : null);

const aBuscaOuNada = (limite, contador, buscar, prazoEmMs) => (limite ? criarABuscaDeFoto({ buscar, prazoEmMs, contar: () => contador.contarABusca(limite) }) : null);

export function montarDependencias(env, { instrucoes, conferirCredencial = null, conferirConta = null, planoDe = null, contador = null, buscar = (...pedido) => fetch(...pedido), prazoEmMs = PRAZO_DO_FORNECEDOR_EM_MS, agora = Date.now }) {
  const planos = lerOsPlanos(env.PLANOS);
  const tetos = lerOsTetos(env);
  const temCredencial = temComoConferir({ conferirCredencial, conferirConta, planoDe });
  if (![env.OPENAI_CHAVE, env.SEGREDO_DA_PESSOA, temCredencial, planos, ...Object.values(tetos)].every(Boolean)) return { ligado: false };
  const oContador = contador ?? contadorRemoto(env.CONTADOR);
  return {
    ligado: true,
    instrucoes,
    conferirConta,
    conferirCredencial: conferirCredencial ?? conferirPelaCredencial({ contador: oContador, segredo: env.SEGREDO_DA_PESSOA, planoDe }),
    agora,
    planos,
    tetos,
    segredoDaPessoa: env.SEGREDO_DA_PESSOA,
    contador: oContador,
    openai: criarAOpenAI({ buscar, chave: env.OPENAI_CHAVE, prazoEmMs }),
    fal: aFalOuNada(env.FAL_CHAVE, buscar, prazoEmMs),
    buscaDeFoto: aBuscaOuNada(lerAsBuscas(env.BUSCAS_DO_OPENVERSE_POR_DIA), oContador, buscar, prazoEmMs),
  };
}
