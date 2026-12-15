'use strict';

const FLUXO_TEMPO_DO_CARTAO = 2800;

function fluxoSituacao() {
  if (Proto.estado.anki) return 'comAnki';
  return Proto.estado.cartoes.length ? 'semAnki' : 'primeiro';
}

function fluxoFazer(frase) {
  const cartao = { frase, estado: 'fazendo' };
  Proto.estado.cartoes.push(cartao);
  return cartao;
}

function fluxoChegar(cartao, aoChegar) {
  cartao.estado = 'no-anki';
  videoPilula({ texto: `${ankiContagem()} no seu Anki`, tom: 'ok', acao: { rotulo: 'Ver', aoClicar: () => mostrarAba('pm') } });
  aoChegar(cartao);
}

function fluxoMandarAoAnki(frase, aoChegar) {
  const cartao = fluxoFazer(frase);
  videoPilula({ texto: 'Fazendo o Cartão…', anel: true });
  depois(FLUXO_TEMPO_DO_CARTAO, () => fluxoChegar(cartao, aoChegar));
}

function fluxoFaltaAnki(texto, rotulo) {
  videoPilula({ texto, tom: 'aviso', acao: { rotulo, aoClicar: () => mostrarAba('pm') } });
}

function fluxoMudarNivel(nivel) {
  Proto.estado.nivel = nivel;
  Proto.variante.aoMudarNivel();
}

function fluxoMudouDeNivel() {
  return Proto.estado.nivel !== 'intermediario';
}

function fluxoDesfazer(linha) {
  fluxoMudarNivel('intermediario');
  conversaTrocarTexto(linha, 'Desfeito: voltei para o Intermediário.');
}

function fluxoBotaoDeDesfazer() {
  return { rotulo: 'Desfazer', variante: 'link', aoClicar: fluxoDesfazer };
}

function fluxoPerguntarNivel(conversa, aoResponder) {
  const botoes = Proto.dados.respostas.map(resposta => ({
    rotulo: resposta.rotulo,
    eco: true,
    aoClicar: () => {
      fluxoMudarNivel(resposta.nivel);
      aoResponder(resposta);
    },
  }));
  conversaDizer(conversa, 'Para você, este Cartão ficou…', { botoes });
}

function fluxoVoltarAoVideo() {
  return { rotulo: 'Voltar ao vídeo', variante: 'primario', icone: 'youtube', aoClicar: () => mostrarAba('video') };
}
