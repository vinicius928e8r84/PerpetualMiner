'use strict';
const estado = { semanaAberta: true, conviteAberto: true };
const telaAtual = () => (location.hash === '#ano' ? 'ano' : 'semana');

function topoDoPainel(tela) {
  const convite = tela === 'ano' && estado.conviteAberto ? conviteDoAno() : '';
  const semana = estado.semanaAberta ? cartaoDaSemana(semanaAtual()) : '';
  return { html: convite + semana, semanaAberta: estado.semanaAberta };
}

function desenhar() {
  const tela = telaAtual();
  document.querySelectorAll('.proto-aba[data-tela]').forEach((aba) => aba.setAttribute('aria-current', String(aba.dataset.tela === tela)));
  montarConteudo(tela, topoDoPainel(tela));
  redesenharAno();
}

function irPara() {
  const tela = telaAtual();
  estado.semanaAberta = tela === 'semana';
  estado.conviteAberto = true;
  fecharAno();
  desenhar();
  if (tela === 'ano') abrirAno();
}

function ligarChave(botao, atributo, [desligada, ligada]) {
  botao.addEventListener('click', () => {
    const liga = document.documentElement.dataset[atributo] !== ligada;
    document.documentElement.dataset[atributo] = liga ? ligada : desligada;
    botao.setAttribute('aria-pressed', String(liga));
    desenhar();
  });
}

const ACOES_DO_PAINEL = [
  ['[data-semana-abre]', () => { estado.semanaAberta = !estado.semanaAberta; }],
  ['[data-semana-fecha]', () => { estado.semanaAberta = false; }],
  ['[data-convite-fecha]', () => { estado.conviteAberto = false; }],
];

function aoClicarNoPainel(e) {
  if (e.target.closest('[data-ano-abre]')) {
    abrirAno();
    return;
  }
  const acao = ACOES_DO_PAINEL.find(([seletor]) => e.target.closest(seletor));
  if (!acao) return;
  acao[1]();
  desenhar();
  $('[data-semana-abre]').focus();
}

$('#conteudo').addEventListener('click', aoClicarNoPainel);
ligarChave($('#chave-parada'), 'semana', ['cheia', 'parada']);
ligarChave($('#chave-total'), 'total', ['fora', 'dentro']);
ligarChave($('#chave-notas'), 'notas', ['fora', 'dentro']);
ligarChave($('#chave-tema'), 'tema', ['escuro', 'claro']);
window.addEventListener('hashchange', irPara);
irPara();
