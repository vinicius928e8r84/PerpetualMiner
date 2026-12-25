'use strict';

(function (raiz) {
  Object.assign(raiz.CATALOGO_DA_VOZ, {
    'COM-01': {
      titulo: 'Agora, cartões dos seus vídeos', frase: 'O ChatGPT escreve cada cartão. Você entra uma vez.',
      continuar: 'Continuar com o ChatGPT',
      preco: 'Precisa do ChatGPT pago (Plus: {plus} por mês, para a OpenAI). O grátis não serve. Nós não cobramos nada.',
      tenhoChave: 'Tenho uma chave da OpenAI', semAssinatura: 'Sem assinatura: a OpenAI pede um crédito mínimo de {credito}.',
      recarga: 'A OpenAI deixa a recarga automática ligada por padrão; dá para desligar na compra.',
      naoPago: 'Não pago o ChatGPT', naoPagoNota: 'Continue com os cartões prontos e guarde as frases dos seus vídeos.',
      esperando: 'Esperando o ChatGPT…',
    },
    'COM-02': {
      naoTerminou: 'A entrada não terminou.', faltouPermitir: 'Faltou permitir o uso do seu plano.',
      naoEntrou: 'Não deu para entrar.', gratisOuGo: 'Se a sua conta é grátis ou Go, ela não serve.',
      naoServe: 'Essa conta não serve: precisa ser Plus ou Pro.',
      acabou: 'Sua entrada no ChatGPT acabou. Seus cartões estão guardados.',
      chaveRecusada: 'A OpenAI não aceitou esta chave.', semCredito: 'Essa chave está sem crédito na OpenAI.',
      semOpenAI: 'Não consegui falar com a OpenAI. Nada foi perdido.', semAnki: 'Não consegui falar com o Anki. Nada foi perdido.',
      conexaoAntiga: 'Atualize a Conexão com o Anki.', conexaoComErro: 'A Conexão com o Anki respondeu com erro. Nada foi perdido.',
      entrarDeNovo: 'Entrar de novo', usarChave: 'Usar uma chave', outraConta: 'Usar outra conta', seguirSem: 'Seguir sem ele',
      colarOutra: 'Colar outra', abrirOpenAI: 'Abrir a OpenAI', tentarDeNovo: 'Tentar de novo', baixar: 'Baixar o arquivo',
    },
  });
})(globalThis.PerpetualMiner = globalThis.PerpetualMiner || {});
