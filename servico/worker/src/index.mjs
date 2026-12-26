import enIniciante from '../instrucoes/en_iniciante.txt';
import ruIniciante from '../instrucoes/ru_iniciante.txt';
import { atender } from './atender.mjs';
import { montarDependencias } from './montar.mjs';

export { ContadorDoServico } from './contador-do-servico.mjs';

const instrucoes = { en_iniciante: enIniciante, ru_iniciante: ruIniciante };

export default {
  fetch: (requisicao, env) => atender(requisicao, montarDependencias(env, { instrucoes, conferirCredencial: null })),
};
