// PROTÓTIPO DESCARTÁVEL (#1051). Variante C: o primeiro Cartão aparece já dentro do Anki, que vem para a frente do
// navegador, com um aviso do PerpetualMiner por cima. O Anki e o celular são desenhos; a revisão funciona no desenho.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { MONTAGEM, ANDAMENTO } = PM.Simulado;
  const { estado, MARCA, quando, doPrototipo } = PM.Pecas;
  const Cartao = PM.TelaDoCartao;

  // No celular o Cartão só chega depois de o Anki sincronizar: aqui, um pouco depois do computador.
  const ATRASO_DO_CELULAR = 1.5;

  // ── o aviso do PerpetualMiner, por cima do Anki ──────────────────
  const AVISO = {
    frente: 'Ele está no baralho <b>Inglês</b>, que eu criei pelo idioma da legenda. Revise aqui mesmo: vire o cartão e responda.',
    voltou: 'O cartão voltou agora, como sempre volta no Anki. Tente de novo.',
    verso: 'A resposta vale: é ela que decide quando este cartão volta.',
    respondido: 'Vi a sua resposta. Falta só uma pergunta, lá no PerpetualMiner.',
  };
  const VOLTAR = '<button type="button" class="veio-botao veio-botao--primario" data-ir="depois">Continuar no PerpetualMiner</button>';
  const BOTAO_DO_AVISO = { respondido: VOLTAR };

  function momento() {
    if (estado.nota) return 'respondido';
    if (estado.lado === 'verso') return 'verso';
    return estado.erros ? 'voltou' : 'frente';
  }

  function aviso() {
    const agora = momento();
    return `<aside class="mesa__aviso" role="status">
      ${MARCA}
      <div class="mesa__aviso-texto">
        <b>PerpetualMiner</b>
        <div class="andamento" data-andamento><span>${ANDAMENTO.noanki.comeco}</span></div>
        <div class="depois" ${quando(MONTAGEM.pronto + 0.3)}><p>${AVISO[agora]}</p>${BOTAO_DO_AVISO[agora] || ''}</div>
      </div>
    </aside>`;
  }

  // ── o navegador, que ficou atrás com o vídeo pausado ─────────────
  const navegadorAtras = () => `<div class="mesa__navegador" aria-hidden="true">
      <span class="janela__aba">PerpetualMiner</span><span class="janela__aba janela__aba--ativa">❚❚ Vídeo de exemplo</span>
    </div>`;

  // ── o Anki de mentira, no computador e no celular ────────────────
  const MENU_DO_ANKI = ['Baralhos', 'Adicionar', 'Painel', 'Estatísticas', 'Sincronizar'];
  const itemDoMenu = (item) => `<span>${item}</span>`;

  function ankiNoComputador() {
    return `<figure class="anki-janela" data-foco>
      <div class="anki-janela__topo"><i></i><i></i><i></i><span>Anki</span></div>
      <div class="anki-janela__menu">${MENU_DO_ANKI.map(itemDoMenu).join('')}</div>
      <div class="anki-janela__corpo">
        <p class="anki-janela__espera" ${quando(MONTAGEM.pronto)}>Nenhum cartão para revisar ainda.</p>
        <div class="chega" ${quando(MONTAGEM.pronto)}>
          <div class="anki-janela__baralho"><span>Baralho <b>Inglês</b></span><span>1 cartão novo</span></div>
          ${Cartao.cartao()}
        </div>
      </div>
      <figcaption>${doPrototipo('Desenho: o Anki, no computador')}</figcaption>
    </figure>`;
  }

  function ankiNoCelular() {
    return `<figure class="anki-celular">
      <div class="anki-celular__tela"><div class="chega" ${quando(MONTAGEM.pronto + ATRASO_DO_CELULAR)}>${Cartao.cartaoDoCelular()}</div></div>
      <figcaption>${doPrototipo('Desenho: o Anki, no celular')}</figcaption>
    </figure>`;
  }

  function cartaoNoAnki() {
    return `<section class="mesa" aria-label="O Anki, na frente do navegador">
      ${aviso()}
      ${navegadorAtras()}
      <div class="mesa__frente">${ankiNoComputador()}${ankiNoCelular()}</div>
    </section>`;
  }

  PM.CenaDoAnki = { cartaoNoAnki };
})(globalThis);
