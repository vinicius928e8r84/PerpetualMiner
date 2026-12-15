// PROTÓTIPO DESCARTÁVEL (#1051). O primeiro Cartão funcionando: frente, virar, verso e as quatro respostas do Anki.
// O Cartão é o mesmo nas três variantes; o que muda é o que cada uma põe em volta dele.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const {
    CARTAO, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, REVISAO, ONDE_A_RESPOSTA_FICA, MONTAGEM, ANDAMENTO,
  } = PM.Simulado;
  const { fotoDoFarol } = PM.Desenhos;
  const { estado, MARCA, ATALHO, segundos, quando, daIA, daPessoa, suposicoes } = PM.Pecas;

  const FRASE = CARTAO.frase.join('');
  const fraseMarcada = (atributos = '') => `${CARTAO.frase[0]}<span class="veio-palavra grifo" ${atributos}>${CARTAO.frase[1]}</span>${CARTAO.frase[2]}`;
  const botaoDeOuvir = (oQue, extra = '') => `<button type="button" class="veio-botao veio-botao--contorno veio-botao--compacto cartao__ouvir ${extra}" data-ouvir="${oQue}">▶ Ouvir</button>`;

  // ── a frente: a Frase com o Termo marcado e a voz (a Frente “Frase com áudio”) ──
  const feitoNoVerso = (oQue, s) => `<span class="parte" ${quando(s)}>✓ ${oQue}</span>`;
  const prontoPorTras = () => `<p class="cartao__por-tras">No verso: ${feitoNoVerso('explicação', MONTAGEM.explicacao)} ${feitoNoVerso('foto', MONTAGEM.foto)}</p>`;
  const POR_TRAS = { monta: prontoPorTras, pronto: () => '', noanki: () => '' };

  function frente() {
    return `<span class="cartao__lado">Frente</span>
      <p class="cartao__pergunta parte" ${quando(MONTAGEM.frase)}>${fraseMarcada(quando(MONTAGEM.termo))}</p>
      <div class="cartao__voz parte" ${quando(MONTAGEM.voz)}>${botaoDeOuvir('frase')}</div>
      ${POR_TRAS[estado.uau]()}
      <div class="cartao__virar chega" ${quando(MONTAGEM.pronto)}>
        <button type="button" class="veio-botao veio-botao--primario" data-virar>Mostrar resposta</button>
        <kbd class="veio-kbd">Espaço</kbd>
      </div>`;
  }

  // ── o verso: a resposta e as quatro notas do Anki ────────────────
  function botaoDaNota(nota) {
    const { rotulo, prazo, tecla } = REVISAO[nota];
    return `<button type="button" class="nota nota--${nota}" data-nota="${nota}"><small>${prazo}</small><b>${rotulo}</b><kbd class="veio-kbd">${tecla}</kbd></button>`;
  }

  const notasDoAnki = () => `<div class="cartao__notas" role="group" aria-label="Como foi?">${Object.keys(REVISAO).map(botaoDaNota).join('')}</div>`;

  function respondido() {
    const { rotulo, volta } = REVISAO[estado.nota];
    return `<p class="cartao__respondido"><span class="veio-selo veio-selo--ok">Respondido: ${rotulo}</span> Ele volta ${volta}.</p>`;
  }

  function verso() {
    const c = CARTAO;
    return `<span class="cartao__lado">Verso</span>
      <p class="cartao__pergunta">${fraseMarcada()}</p>
      <div class="cartao__resposta">
        <div class="cartao__foto">${fotoDoFarol()}</div>
        <div class="cartao__corpo">
          <div class="cartao__termo"><b>${c.termo}</b><span>${c.ipa}</span>${botaoDeOuvir('termo')}</div>
          <p class="cartao__significado"><b>${c.significado}</b> · ${c.explicacao[estado.resposta || 'bom']}</p>
          <p class="cartao__traducao">${c.traducao}</p>
        </div>
      </div>
      ${estado.nota ? respondido() : notasDoAnki()}`;
  }

  const LADOS = { frente, verso };
  const AO_VIRAR = { true: 'cartao--virando', false: '' };

  function cartao({ fazendo = false, classe = '' } = {}) {
    const montando = fazendo && estado.animar;
    const classes = [`cartao--${estado.lado}`, montando ? 'cartao--fazendo' : '', AO_VIRAR[estado.virando], classe].join(' ');
    return `<article class="cartao cartao--pronto ${classes}" style="--espera:${estado.animar ? segundos(MONTAGEM.pronto) : 0}s" aria-label="Cartão: ${estado.lado}">
      ${LADOS[estado.lado]()}
    </article>`;
  }

  const cartaoDoCelular = () => `<article class="cartao cartao--mini"><p class="cartao__pergunta">${fraseMarcada()}</p></article>`;

  // ── o que a IA diz em volta do Cartão: cada variante mostra do seu jeito ──
  const PEDIDO = {
    frente: 'Tente lembrar o que quer dizer a palavra marcada. Depois vire o cartão.',
    verso: 'Acertou? Responda como no Anki: é a resposta que decide quando este cartão volta.',
  };
  const VOLTOU = 'Sem problema: o cartão voltou agora, como volta no Anki. Tente de novo.';
  const voltouAgora = () => [estado.erros > 0, estado.lado === 'frente'].every(Boolean);
  const textoDoPedido = () => (voltouAgora() ? VOLTOU : PEDIDO[estado.lado]);

  const andamento = () => `<div class="andamento" data-andamento aria-live="polite">${MARCA}<span>${ANDAMENTO[estado.uau].comeco}</span></div>`;

  const PERGUNTA_DO_NIVEL = 'E a explicação do verso, estava fácil, boa ou difícil de entender?';
  const DESFAZER_A_NOTA = '<button type="button" class="veio-botao veio-botao--link" data-desfazer-nota>↩ Desfazer</button>';
  const DESFAZER_O_NIVEL = '<button type="button" class="veio-botao veio-botao--link" data-desfazer>↩ Desfazer</button>';

  function botaoDoNivel(resposta) {
    const marcado = estado.resposta === resposta;
    return `<button type="button" class="veio-botao ${marcado ? 'veio-botao--secundario' : 'veio-botao--contorno'} veio-botao--compacto" aria-pressed="${marcado}" data-resposta="${resposta}">${ROTULO_DA_RESPOSTA[resposta]}</button>`;
  }
  const botoesDoNivel = () => `<span class="pedidos">${Object.keys(ROTULO_DA_RESPOSTA).map(botaoDoNivel).join('')}</span>`;

  // ── variante B: o Cartão dentro da conversa do Painel, inteiro de uma vez ──
  function respostaDoNivel() {
    if (!estado.resposta) return '';
    return `${daPessoa(ROTULO_DA_RESPOSTA[estado.resposta])}
      ${daIA(`${REACAO_AO_NIVEL[estado.resposta]} ${DESFAZER_O_NIVEL}`)}
      ${PM.TelaDoAnki.conviteDoAnki()}`;
  }

  function depoisDaNota() {
    const supus = suposicoes([['Inglês', 'pela legenda'], ['Explicação em português', 'pelo seu navegador'], ['Nível Intermediário', 'para começar']]);
    return `${daPessoa(REVISAO[estado.nota].rotulo)}
      ${daIA(`Anotado. ${ONDE_A_RESPOSTA_FICA[estado.anki]} ${DESFAZER_A_NOTA}`)}
      ${daIA(`Supus pelo que vi: ${supus}`)}
      ${daIA(`${PERGUNTA_DO_NIVEL} ${botoesDoNivel()}`)}
      ${respostaDoNivel()}`;
  }

  const depoisDoCartao = () => `<div class="depois" ${quando(MONTAGEM.pronto + 0.3)}>${estado.nota ? depoisDaNota() : daIA(textoDoPedido())}</div>`;

  function fioDoCartao() {
    return `${daPessoa(`<q>${FRASE}</q><small>do vídeo, com ${ATALHO}</small>`)}
      ${andamento()}
      <div class="chega" ${quando(MONTAGEM.pronto)}>${cartao()}</div>
      ${depoisDoCartao()}`;
  }

  PM.TelaDoCartao = {
    FRASE, fraseMarcada, cartao, cartaoDoCelular, andamento, textoDoPedido, botoesDoNivel,
    PERGUNTA_DO_NIVEL, DESFAZER_A_NOTA, DESFAZER_O_NIVEL, fioDoCartao,
  };
})(globalThis);
