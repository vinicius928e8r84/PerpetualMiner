// PROTÓTIPO DESCARTÁVEL (#1051). O primeiro Cartão funcionando: frente, virar, verso e as quatro respostas do Anki.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const {
    CARTAO, ROTULO_DA_RESPOSTA, REACAO_AO_NIVEL, REVISAO, ONDE_A_RESPOSTA_FICA, MONTAGEM, ANDAMENTO,
  } = PM.Simulado;
  const { fotoDoFarol } = PM.Desenhos;
  const { estado, MARCA, ATALHO, segundos, quando, daIA, daPessoa, botaoDeSeguir, suposicoes, lugarDeAgora } = PM.Pecas;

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

  const FORMA_DO_CARTAO = { aba: 'cartao--largo', painel: '' };
  const chegaDeUmaVez = (html) => `<div class="chega" ${quando(MONTAGEM.pronto)}>${html}</div>`;

  function cenaDoAnki() {
    return `<div class="cena-anki">
      <figure class="anki-janela">
        <div class="anki-janela__topo"><i></i><i></i><i></i><span>Anki</span></div>
        <div class="anki-janela__baralho"><span>Baralho <b>Inglês</b></span><span>1 cartão novo</span></div>
        ${cartao()}
        <figcaption>No computador</figcaption>
      </figure>
      <figure class="anki-celular">
        <div class="anki-celular__tela">${cartaoDoCelular()}</div>
        <figcaption>No celular</figcaption>
      </figure>
    </div>`;
  }

  const UAU = {
    monta: () => cartao({ fazendo: true, classe: FORMA_DO_CARTAO[lugarDeAgora()] }),
    pronto: () => chegaDeUmaVez(cartao({ classe: FORMA_DO_CARTAO[lugarDeAgora()] })),
    noanki: () => chegaDeUmaVez(cenaDoAnki()),
  };

  // ── a conversa em volta do Cartão ────────────────────────────────
  const PEDIDO = {
    frente: 'Tente lembrar o que quer dizer a palavra marcada. Depois vire o cartão.',
    verso: 'Acertou? Responda como no Anki: é a resposta que decide quando este cartão volta.',
  };
  const VOLTOU = 'Sem problema: o cartão voltou agora, como volta no Anki. Tente de novo.';
  const pedidoDaVez = () => daIA(estado.erros && estado.lado === 'frente' ? VOLTOU : PEDIDO[estado.lado]);

  const PROXIMO_DEPOIS_DO_NIVEL = {
    antes: () => PM.TelaDoAnki.conviteDoAnki(),
    depois: () => `${daIA('O cartão já está no Anki, no baralho <b>Inglês</b>, que eu criei pelo idioma da legenda.')}
      ${botaoDeSeguir('Continuar o vídeo', 'depois')}`,
  };

  function botaoDoNivel(resposta) {
    const marcado = estado.resposta === resposta;
    return `<button type="button" class="veio-botao ${marcado ? 'veio-botao--secundario' : 'veio-botao--contorno'} veio-botao--compacto" aria-pressed="${marcado}" data-resposta="${resposta}">${ROTULO_DA_RESPOSTA[resposta]}</button>`;
  }

  function respostaDoNivel() {
    if (!estado.resposta) return '';
    return `${daPessoa(ROTULO_DA_RESPOSTA[estado.resposta])}
      ${daIA(`${REACAO_AO_NIVEL[estado.resposta]} <button type="button" class="veio-botao veio-botao--link" data-desfazer>↩ Desfazer</button>`)}
      ${PROXIMO_DEPOIS_DO_NIVEL[estado.anki]()}`;
  }

  function depoisDaNota() {
    const supus = suposicoes([['Inglês', 'pela legenda'], ['Explicação em português', 'pelo seu navegador'], ['Nível Intermediário', 'para começar']]);
    return `${daPessoa(REVISAO[estado.nota].rotulo)}
      ${daIA(`Anotado. ${ONDE_A_RESPOSTA_FICA[estado.anki]} <button type="button" class="veio-botao veio-botao--link" data-desfazer-nota>↩ Desfazer</button>`)}
      ${daIA(`Supus pelo que vi: ${supus}`)}
      ${daIA(`E a explicação do verso, estava fácil, boa ou difícil de entender?
        <span class="pedidos">${Object.keys(ROTULO_DA_RESPOSTA).map(botaoDoNivel).join('')}</span>`)}
      ${respostaDoNivel()}`;
  }

  function depoisDoCartao() {
    return `<div class="depois" ${quando(MONTAGEM.pronto + 0.3)}>${estado.nota ? depoisDaNota() : pedidoDaVez()}</div>`;
  }

  function fioDoCartao() {
    return `${daPessoa(`<q>${FRASE}</q><small>do vídeo, com ${ATALHO}</small>`)}
      <div class="andamento" data-andamento aria-live="polite">${MARCA}<span>${ANDAMENTO[estado.uau].comeco}</span></div>
      ${UAU[estado.uau]()}
      ${depoisDoCartao()}`;
  }

  PM.TelaDoCartao = { fioDoCartao, FRASE };
})(globalThis);
