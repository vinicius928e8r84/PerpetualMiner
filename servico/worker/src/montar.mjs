import { comOPlanoPago, montarAAssinatura } from './assinatura.mjs';
import { lerOsPlanos, lerOTeto } from './configuracao.mjs';
import { contadorRemoto } from './contador-do-servico.mjs';
import { conferirPelaCredencial } from './credencial.mjs';
import { criarAFal } from './fal.mjs';
import { criarAOpenAI } from './openai.mjs';
import { lerAConfiguracaoDoPlano, planoDaConta } from './plano-da-conta.mjs';

const PRAZO_DO_FORNECEDOR_EM_MS = 30_000;

const lerOsTetos = env => ({
  teste: lerOTeto(env.TETO_DO_TESTE_EM_DOLARES),
  pagantes: lerOTeto(env.TETO_DOS_PAGANTES_EM_DOLARES),
  rede: lerOTeto(env.TETO_POR_REDE_EM_DOLARES),
});

const aFalOuNada = (chave, buscar, prazoEmMs) => (chave ? criarAFal({ buscar, chave, prazoEmMs }) : null);

const oPlanoDeFora = planoDe => ({ planoDe, comecarOTeste: null, cartoesDoGratuito: 0 });

function oPlanoGuardado(env, guardados) {
  const configuracao = lerAConfiguracaoDoPlano(env);
  return { ...planoDaConta({ guardados, segredo: env.SEGREDO_DA_PESSOA, configuracao }), cartoesDoGratuito: configuracao.cartoesDoGratuito };
}

export function montarDependencias(env, { instrucoes, conferirCredencial = null, conferirConta = null, planoDe = null, contador = null, buscar = (...pedido) => fetch(...pedido), prazoEmMs = PRAZO_DO_FORNECEDOR_EM_MS, agora = Date.now }) {
  const planos = lerOsPlanos(env.PLANOS);
  const tetos = lerOsTetos(env);
  const temCredencial = conferirCredencial ?? conferirConta;
  if (![env.OPENAI_CHAVE, env.SEGREDO_DA_PESSOA, temCredencial, planos, ...Object.values(tetos)].every(Boolean)) return { ligado: false };
  const oContador = contador ?? contadorRemoto(env.CONTADOR);
  const plano = conferirConta && !planoDe ? comOPlanoPago(oPlanoGuardado(env, oContador), oContador) : oPlanoDeFora(planoDe);
  return {
    ligado: true,
    instrucoes,
    conferirConta,
    conferirCredencial: conferirCredencial ?? conferirPelaCredencial({ contador: oContador, segredo: env.SEGREDO_DA_PESSOA, planoDe: plano.planoDe }),
    comecarOTeste: plano.comecarOTeste,
    cartoesDoGratuito: plano.cartoesDoGratuito,
    agora,
    planos,
    tetos,
    segredoDaPessoa: env.SEGREDO_DA_PESSOA,
    contador: oContador,
    openai: criarAOpenAI({ buscar, chave: env.OPENAI_CHAVE, prazoEmMs }),
    fal: aFalOuNada(env.FAL_CHAVE, buscar, prazoEmMs),
    assinatura: montarAAssinatura(env, { planos, buscar, prazoEmMs, contador: oContador, agora }),
  };
}
