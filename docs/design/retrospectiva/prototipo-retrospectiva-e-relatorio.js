'use strict';
const TELAS = {
  'retro-a': () => montarQuadros('retro-a'), 'retro-ab': () => montarQuadros('retro-ab'), 'retro-b': montarPoster, 'retro-c': montarCorte, 'retro-mes': montarMes, 'retro-marcos': montarMarco, 'sem-chega': montarChegada,
};
const telaAtual = () => $('.tela.ativa').id;

function abrir(id) {
  if (!document.getElementById(id)) id = 'retro-a';
  document.querySelectorAll('.tela').forEach((t) => t.classList.toggle('ativa', t.id === id));
  document.querySelectorAll('.proto-aba[data-tela]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tela === id)));
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
  const painel = $(`#${id} .painel`);
  if (painel) montarPainel(painel);
  else TELAS[id]();
}

function ligarChave(botao, atributo, [desligada, ligada]) {
  botao.addEventListener('click', () => {
    const liga = document.documentElement.dataset[atributo] !== ligada[0];
    const [valor, rotulo] = liga ? ligada : desligada;
    document.documentElement.dataset[atributo] = valor;
    botao.setAttribute('aria-pressed', String(liga));
    botao.textContent = rotulo;
    abrir(telaAtual());
  });
}

document.querySelectorAll('.proto-aba[data-tela]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.tela)));
ligarChave($('#chave-total'), 'total', [['fora', 'Total de Frases: fora'], ['dentro', 'Total de Frases: dentro']]);
ligarChave($('#chave-parada'), 'semana', [['cheia', 'Semana parada: não'], ['parada', 'Semana parada: sim']]);
$('#trocar-tema').addEventListener('click', (e) => {
  const claro = document.documentElement.dataset.tema !== 'claro';
  document.documentElement.dataset.tema = claro ? 'claro' : 'escuro';
  e.currentTarget.textContent = claro ? 'Tema escuro' : 'Tema claro';
  document.querySelectorAll('canvas[data-imagem-de]').forEach(pintarImagem);
});
window.addEventListener('hashchange', () => abrir(location.hash.slice(1)));
abrir(location.hash.slice(1) || 'retro-a');
