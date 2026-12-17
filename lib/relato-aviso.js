'use strict';

(function (raiz) {
  const RESULTADO = Object.freeze({ ENVIADO: 'enviado', EM_REVISAO: 'emRevisao', GUARDADO: 'guardado' });

  const aviso = (titulo, ligacao = null) => ({ falhou: false, titulo, ligacao });
  const ligacaoDaIssue = (url, textoDaVoz) => (url ? { rotulo: textoDaVoz('REL-04.ver'), href: url } : null);

  const AVISOS = new Map([
    [RESULTADO.ENVIADO, (desfecho, textoDaVoz) => aviso(textoDaVoz('REL-04.enviado'), ligacaoDaIssue(desfecho.url, textoDaVoz))],
    [RESULTADO.EM_REVISAO, (desfecho, textoDaVoz) => aviso(textoDaVoz('REL-04.enviado'))],
    [RESULTADO.GUARDADO, (desfecho, textoDaVoz) => aviso(raiz.RelatoGuardado.textoDoGuardado(desfecho, textoDaVoz))],
  ]);

  const naoDeu = textoDaVoz => ({ falhou: true, titulo: textoDaVoz('REL-04.naoDeu'), ligacao: null });

  const doDesfecho = (desfecho, textoDaVoz) => AVISOS.get(desfecho?.resultado)?.(desfecho, textoDaVoz) ?? naoDeu(textoDaVoz);

  const daResposta = (resposta, textoDaVoz) => doDesfecho(resposta?.ok === true ? resposta.desfecho : null, textoDaVoz);

  raiz.RelatoAviso = Object.freeze({ RESULTADO, doDesfecho, daResposta });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
