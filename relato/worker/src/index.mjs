import { atender } from './atender.mjs';
import { montarDependencias } from './montar.mjs';

export { EstadoDoRelato } from './estado.mjs';

export default {
  fetch: (requisicao, env) => atender(requisicao, montarDependencias(env)),
};
