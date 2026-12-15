// PROTÓTIPO DESCARTÁVEL (#1051). Variante A: um palco só, na aba que abre ao instalar. Não há histórico de conversa:
// uma trilha de três paradas (a frase do vídeo, o Cartão, o Anki), uma fala da IA por vez e um objeto grande no meio.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { REACAO_AO_NIVEL, ONDE_A_RESPOSTA_FICA, MONTAGEM } = PM.Simulado;
  const { FALAS } = PM.SimuladoDoAnki;
  const { estado, MARCA, ATALHO, quando, oQueSupus, MUDAR_EM_CONFIGURACOES } = PM.Pecas;
  const Cartao = PM.TelaDoCartao;
  const Anki = PM.TelaDoAnki;

  // ── a trilha: onde a frase está no caminho até o Anki ────────────
  const PARADAS = ['Frase do vídeo', 'Cartão', 'Anki'];
  const PARADA_DO_PASSO = { loja: 0, ia: 0, video: 0, cartao: 1, anki: 2, depois: 3 };
  const MARCA_DA_PARADA = { feita: () => '✓', agora: (i) => i + 1, espera: (i) => i + 1 };
  const AGORA = { agora: 'aria-current="step"' };

  function situacaoDa(i) {
    const agora = PARADA_DO_PASSO[estado.passo];
    if (i < agora) return 'feita';
    return i === agora ? 'agora' : 'espera';
  }

  function parada(rotulo, i) {
    const situacao = situacaoDa(i);
    return `<li class="trilha__parada trilha__parada--${situacao}" ${AGORA[situacao] || ''}><i>${MARCA_DA_PARADA[situacao](i)}</i><span>${rotulo}</span></li>`;
  }

  const trilha = () => `<ol class="trilha" aria-label="O caminho da frase até o Anki">${PARADAS.map(parada).join('')}</ol>`;

  // ── o palco: a fala da vez, o objeto e, quando há o que decidir, o pedido ──
  const linha = (html) => `<p class="palco__linha">${MARCA}<span>${html}</span></p>`;
  const pedido = (html) => (html ? `<div class="palco__pedido" data-foco>${html}</div>` : '');
  // Sem pedido, o que o protótipo traz para a vista é o próprio objeto.
  const FOCO_NO_OBJETO = { true: '', false: 'data-foco' };

  function palco({ fala = '', objeto = '', peca = '' }) {
    return `<div class="palco">
      <header class="palco__topo">${MARCA}<b>PerpetualMiner</b></header>
      ${trilha()}
      <div class="palco__fala" aria-live="polite">${fala}</div>
      <div class="palco__objeto" ${FOCO_NO_OBJETO[Boolean(peca)]}>${objeto}</div>
      ${pedido(peca)}
    </div>`;
  }

  // ── a primeira tela: a IA se apresenta e pede o único gesto ──────
  function inicio() {
    return palco({
      objeto: `<div class="palco__abertura">
        <h1>Eu faço cartões de estudo com as frases dos vídeos que você vê.</h1>
        <p>Abra um vídeo com legenda. Gostou de uma frase? Aperte ${ATALHO}. O resto é comigo: não precisa configurar nada.</p>
        <button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="video">Aceitar e abrir um vídeo de exemplo</button>
        <small class="aceite">Ao aceitar, a frase que você escolher vai para a IA do PerpetualMiner. <u>Saiba mais</u></small>
      </div>`,
    });
  }

  // ── o Cartão montado à vista, e a conversa reduzida a uma fala por vez ──
  function momentoDoCartao() {
    if (estado.resposta) return 'nivelado';
    return estado.nota ? 'respondido' : estado.lado;
  }

  const esperaEPedido = () => `${estado.erros ? '' : Cartao.andamento()}
    <div class="depois" ${quando(MONTAGEM.pronto + 0.3)}>${linha(Cartao.textoDoPedido())}</div>`;

  const FALA_DO_CARTAO = {
    frente: esperaEPedido,
    verso: () => linha(Cartao.textoDoPedido()),
    respondido: () => linha(`Anotado. ${ONDE_A_RESPOSTA_FICA.antes} ${Cartao.DESFAZER_A_NOTA}`),
    nivelado: () => linha(`${REACAO_AO_NIVEL[estado.resposta]} ${Cartao.DESFAZER_O_NIVEL}`),
  };

  const conviteDoAnki = () => `<p>${FALAS.abertura.antes}</p><p class="palco__papel">${FALAS.papel}</p>${Anki.BOTAO_DE_LIGAR}`;

  const PEDIDO_DO_CARTAO = {
    frente: () => '',
    verso: () => '',
    respondido: () => `<p>${Cartao.PERGUNTA_DO_NIVEL}</p>${Cartao.botoesDoNivel()}`,
    nivelado: conviteDoAnki,
  };

  function cartao() {
    const momento = momentoDoCartao();
    return palco({
      fala: FALA_DO_CARTAO[momento](),
      objeto: Cartao.cartao({ fazendo: true, classe: 'cartao--largo' }),
      peca: PEDIDO_DO_CARTAO[momento](),
    });
  }

  // ── o Anki sendo ligado: a lista do que a IA faz sozinha é o objeto ──
  const FALA_DO_ANKI = {
    convite: () => FALAS.abertura.antes,
    instalando: () => FALAS.instalando,
    ligando: () => FALAS.instalando,
    ligado: () => FALAS.ligado.antes,
  };
  const falaDoAnki = () => (FALA_DO_ANKI[estado.fase] || Anki.textoDoGesto)();

  const PEDIDO_DO_ANKI = {
    convite: () => `<p class="palco__papel">${FALAS.papel}</p>${Anki.BOTAO_DE_LIGAR}`,
    ligado: () => '<button type="button" class="veio-botao veio-botao--primario botao-grande" data-ir="depois">Continuar o vídeo</button>',
  };

  function anki() {
    return palco({
      fala: linha(falaDoAnki()),
      objeto: `<div class="palco__comigo"><h2>O que fica comigo</h2>${Anki.listaDasEtapas()}</div>`,
      peca: (PEDIDO_DO_ANKI[estado.fase] || (() => ''))(),
    });
  }

  // ── depois: o que a IA supôs, para conferir de uma olhada ────────
  const linhaDoResumo = ([oQue, deOnde]) => `<li><b>${oQue}</b><span>${deOnde}</span></li>`;

  function depois() {
    return palco({
      fala: linha(`Pronto. Daqui em diante é só ${ATALHO} na frase: o cartão vai direto para o Anki.`),
      objeto: `<div class="palco__resumo">
        <h2>O que eu supus até aqui</h2>
        <ul>${oQueSupus().map(linhaDoResumo).join('')}</ul>
        ${MUDAR_EM_CONFIGURACOES}
      </div>
      <p class="palco__resto">O resto eu peço na hora em que fizer falta. A Conta, por exemplo, só quando você quiser as suas frases em outro computador.</p>`,
    });
  }

  PM.Palco = { inicio, cartao, anki, depois };
})(globalThis);
