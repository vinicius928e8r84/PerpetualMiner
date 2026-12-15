// PROTÓTIPO DESCARTÁVEL (#1051). A moldura do protótipo, que não faz parte de nenhuma variante: o menu da barra
// flutuante (ir para uma tela, mudar a espera e o computador) e as notas, que ficam fechadas até depois do teste.
(function (raiz) {
  'use strict';

  const PM = raiz.PrimeiroMinuto;
  const { CAMINHO, PASSOS, PERGUNTAS, OPCOES, JA_DECIDIDO, O_QUE_E_SIMULADO, NOTAS } = PM.Simulado;
  const { SISTEMAS } = PM.SimuladoDoAnki;
  const { estado } = PM.Pecas;
  const { quadro } = PM.TelaDoAnki;

  const menu = document.getElementById('proto-menu');
  const rotuloDaVariante = document.getElementById('proto-variante');
  const botaoDoMenu = document.querySelector('[data-menu]');

  // ── o menu: ir para uma tela e mudar o que é simulado ────────────
  const opcao = (atributo, valor, rotulo, marcada) => `<button type="button" ${atributo}="${valor}" aria-pressed="${marcada}">${rotulo}</button>`;
  const grupo = (titulo, botoes) => `<div class="proto-grupo"><b>${titulo}</b><div class="proto-opcoes">${botoes.join('')}</div></div>`;

  const TEM_ANKI = { nao: 'Não tem', sim: 'Já tem' };
  const opcaoDoPasso = (passo) => opcao('data-passo', passo, PASSOS[passo], estado.passo === passo);
  const opcaoDoSistema = (so) => opcao('data-so', so, SISTEMAS[so].nome, estado.so === so);
  const opcaoDoAnki = (tem) => opcao('data-tem-anki', tem, TEM_ANKI[tem], estado.temAnki === tem);

  const GRUPOS = [
    () => grupo('Ir para', CAMINHO[estado.anki].map(opcaoDoPasso)),
    () => grupo('Espera do Cartão', [opcao('data-ritmo', 'lento', '10 s', !estado.rapido), opcao('data-ritmo', 'rapido', '3 s', estado.rapido)]),
    () => grupo('Computador', Object.keys(SISTEMAS).map(opcaoDoSistema)),
    () => grupo('O Anki neste computador', Object.keys(TEM_ANKI).map(opcaoDoAnki)),
  ];

  // ── as notas: o que cada variante responde, o que já estava decidido e o que é simulado ──
  const item = (html) => `<li>${html}</li>`;
  const lista = (itens) => `<ul>${itens.map(item).join('')}</ul>`;
  const oQueResponde = () => Object.keys(PERGUNTAS).map((pergunta) => `<b>${PERGUNTAS[pergunta]}</b> ${OPCOES[pergunta][estado[pergunta]]}`);
  const ABERTAS = { true: 'open', false: '' };

  function notas(abertas) {
    return `<details class="proto-notas" ${ABERTAS[abertas]}>
      <summary>Notas: abra só depois do teste dos 3 segundos</summary>
      <h3>O que a variante ${estado.variante} responde</h3>${lista(oQueResponde())}
      <h3>Nesta tela (${PASSOS[estado.passo]})</h3>${lista(NOTAS[estado.passo](estado))}
      <h3>Já decidido no #1050, igual nas três</h3>${lista(JA_DECIDIDO)}
      <h3>O que é simulado</h3><p>${O_QUE_E_SIMULADO}</p>
      <div class="proto-quadro">${quadro()}</div>
    </details>`;
  }

  // O menu só é redesenhado quando muda o que ele mostra: assim as notas não fecham a cada passo do Anki.
  const retrato = () => [estado.variante, estado.passo, estado.rapido, estado.so, estado.temAnki].join('|');
  let desenhado = '';

  function desenharOMenu() {
    const abertas = Boolean(menu.querySelector('details')?.open);
    menu.innerHTML = GRUPOS.map((desenhar) => desenhar()).join('') + notas(abertas);
    desenhado = retrato();
  }

  function atualizar() {
    rotuloDaVariante.textContent = `Variante ${estado.variante}`;
    if (desenhado !== retrato()) desenharOMenu();
  }

  function abrirOuFechar(abrir = menu.hidden) {
    menu.hidden = !abrir;
    botaoDoMenu.setAttribute('aria-expanded', String(abrir));
  }

  PM.Moldura = { atualizar, abrirOuFechar, fechar: () => abrirOuFechar(false) };
})(globalThis);
