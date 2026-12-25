import enIniciante from '../../instrucoes/en_iniciante.txt';
import ruIniciante from '../../instrucoes/ru_iniciante.txt';
import { atender } from '../../src/atender.mjs';
import { montarDependencias } from '../../src/montar.mjs';

export { ContadorDoServico } from '../../src/contador-do-servico.mjs';

const instrucoes = { en_iniciante: enIniciante, ru_iniciante: ruIniciante };

async function conferirCredencial(requisicao) {
  const [, uid, plano] = /^Bearer (\w+):(\w+)$/.exec(requisicao.headers.get('authorization') ?? '') ?? [];
  return uid ? { uid, plano } : null;
}

export default {
  fetch: (requisicao, env) => atender(requisicao, montarDependencias(env, {
    instrucoes,
    conferirCredencial,
    buscar: (url, opcoes) => fetch(`${env.OPENAI_DE_MENTIRA}${new URL(url).pathname}`, opcoes),
    prazoEmMs: 3000,
  })),
};
