'use strict';

(function (raiz) {
  Object.assign(raiz.CATALOGO_DA_VOZ, {
    'REL-01': { nome: 'Reportar bug', apoio: 'Algo errado? Conte aqui.' },

    'REL-02': {
      titulo: 'Reportar um problema', rotuloDoCampo: 'O que aconteceu?', dicaDoCampo: 'O que aconteceu? Pode enviar em branco.',
      enviar: 'Enviar', fechar: 'Fechar',
    },

    'REL-03': { consentimento: 'O relato leva uma captura da tela e dados técnicos, que só o dono vê.', entendi: 'Entendi' },

    'REL-04': {
      enviado: 'Relato enviado', ver: 'Ver', naoDeu: 'Não deu para enviar agora',
      guardado: 'Relato guardado. Sai sozinho quando a internet voltar.',
      limite: 'Limite de relatos atingido. Este sai sozinho a partir das {hora}.',
      limiteAmanha: 'Limite de relatos atingido. Este sai sozinho amanhã a partir das {hora}.',
      limiteDia: 'Limite de relatos atingido. Este sai sozinho a partir de {data}, às {hora}.',
    },

    'REL-05': { guardados: '{n} {n|relato guardado|relatos guardados}', tentarAgora: 'Tentar agora' },

    'REL-06': { reportar: 'Reportar', fraseErrada: 'Frase errada? Reportar' },

    'REL-07': {
      anexar: 'Anexar imagem', dica: 'colar ou arrastar uma imagem',
      miniatura: 'Imagem anexada {n}', tirar: 'Tirar a imagem {n}',
      tipo: 'Só imagens PNG, JPEG ou WebP.', tamanho: 'Imagem acima de 5 MB não entra.', quantos: 'Até 3 imagens por relato.',
    },

    'REL-08': {
      nome: 'Sem suporte · Pedir este site', titulo: 'Pedir este site', inicioDaDescricao: 'Site sem suporte. ',
      apoio: 'Se o vídeo tem legenda, ligue-a. Para minerar um texto da página, selecione e aperte {atalho}.',
      apoioSemAtalho: 'Se o vídeo tem legenda, ligue-a. Para minerar um texto da página, selecione e use o botão direito.',
      aviso: 'Este site ainda não tem suporte.', enviar: 'Pedir este site',
    },
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
