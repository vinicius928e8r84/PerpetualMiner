import { atender } from './atender.mjs';
import { montarDependencias } from './montar.mjs';
import { responderVersao } from './versao.mjs';

export { EstadoDoRelato } from './estado.mjs';

export default {
  fetch: (requisicao, env) => responderVersao(requisicao, env) ?? atender(requisicao, montarDependencias(env)),
};
