import enIniciante from '../instrucoes/en_iniciante.txt';
import ruIniciante from '../instrucoes/ru_iniciante.txt';
import { atender } from './atender.mjs';
import { criarOVerificadorDoFirebase } from './firebase.mjs';
import { montarDependencias } from './montar.mjs';

export { ContadorDoServico } from './contador-do-servico.mjs';

const instrucoes = { en_iniciante: enIniciante, ru_iniciante: ruIniciante };

let verificador = null;
const oVerificadorDe = projeto => (projeto ? (verificador ??= criarOVerificadorDoFirebase({ projeto })) : null);

export default {
  fetch: (requisicao, env) => atender(requisicao, montarDependencias(env, { instrucoes, conferirConta: oVerificadorDe(env.PROJETO_DO_FIREBASE) })),
};
