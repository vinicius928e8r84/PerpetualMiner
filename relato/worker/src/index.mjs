import { atender } from './atender.mjs';
import { montarDependencias } from './montar.mjs';
import { pedeAVersao, responderVersao } from './versao.mjs';

export { EstadoDoRelato } from './estado.mjs';

export default {
  fetch: (requisicao, env) => (pedeAVersao(requisicao) ? responderVersao(requisicao, env) : atender(requisicao, montarDependencias(env))),
};
