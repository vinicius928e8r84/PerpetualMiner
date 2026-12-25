'use strict';

(function (raiz) {
  raiz.CATALOGO_DA_VOZ_EM_INGLES = Object.assign(raiz.CATALOGO_DA_VOZ_EM_INGLES || {}, {
    'REL-01': { nome: 'Report a bug', apoio: 'Something wrong? Tell us here.' },

    'REL-02': {
      titulo: 'Report a problem', rotuloDoCampo: 'What happened?', dicaDoCampo: 'What happened? You can send it blank.',
      enviar: 'Send', fechar: 'Close',
    },

    'REL-03': { consentimento: 'The report includes technical details and a screenshot. Only the developer sees the screenshot.', entendi: 'Got it' },

    'REL-04': {
      enviado: 'Report sent', ver: 'View', naoDeu: 'Couldn’t send it right now',
      guardado: 'Report saved. It will be sent by itself when you’re back online.',
      limite: 'Report limit reached. This one will be sent by itself after {hora}.',
      limiteAmanha: 'Report limit reached. This one will be sent by itself tomorrow after {hora}.',
      limiteDia: 'Report limit reached. This one will be sent by itself after {hora} on {data}.',
    },

    'REL-05': { guardados: '{n} {n|saved report|saved reports}', tentarAgora: 'Try now' },

    'REL-06': { reportar: 'Report', fraseErrada: 'Wrong sentence? Report it' },

    'REL-07': {
      anexar: 'Attach image', dica: 'paste or drag an image',
      miniatura: 'Attached image {n}', tirar: 'Remove image {n}',
      tipo: 'Only PNG, JPEG or WebP images.', tamanho: 'Images over 5 MB can’t be attached.', quantos: 'Up to 3 images per report.',
    },

    'REL-08': {
      nome: 'Unsupported site · Report as a bug', titulo: 'Report as a bug', inicioDaDescricao: 'Unsupported site. ',
      aviso: 'This site isn’t supported yet.', apoio: 'Report it as a bug and we’ll take a look.', enviar: 'Report as a bug',
    },
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
