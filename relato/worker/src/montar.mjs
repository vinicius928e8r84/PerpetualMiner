import { estadoRemoto } from './estado.mjs';
import { criarGitHub } from './github.mjs';
import { destinoPrivadoNoGitHub, issuesDe } from './issues.mjs';
import { criarLimites } from './limites.mjs';
import { criarTitulador } from './titulo.mjs';

const CACHE_DO_ISOLATE = {};

export function montarDependencias(env, { buscar = (...pedido) => fetch(...pedido), estado = estadoRemoto(env.ESTADO), agora = () => Date.now(), sortear = () => crypto.randomUUID(), cache = CACHE_DO_ISOLATE, prazoDaIAEmMs } = {}) {
  const github = criarGitHub({ buscar, appId: env.GITHUB_APP_ID, chavePrivada: env.GITHUB_APP_CHAVE_PRIVADA, instalacao: env.GITHUB_APP_INSTALACAO_ID, agora, cache });
  return {
    estado,
    limites: criarLimites(estado, env.SEGREDO_DO_IP),
    publico: issuesDe(github, env.REPO_PUBLICO),
    privado: destinoPrivadoNoGitHub({ github, repo: env.REPO_PRIVADO, agora }),
    titulador: criarTitulador({ ia: env.AI, modelo: env.MODELO_DE_TITULO, prazoEmMs: prazoDaIAEmMs }),
    sortear,
    repoPublico: env.REPO_PUBLICO,
    nomeDoRepoPrivado: env.REPO_PRIVADO.split('/').pop(),
  };
}
