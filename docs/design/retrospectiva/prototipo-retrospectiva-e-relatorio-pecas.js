'use strict';
const fmt = (n) => n.toLocaleString('pt-BR').replace('.', '<span class="milhar">.</span>');
const $ = (s, raiz = document) => raiz.querySelector(s);
const cristal = (tam) => `<svg class="cristal" width="${tam}" height="${tam}" viewBox="26 10 76 108" aria-hidden="true">
  <polygon points="64,14 64,114 38,92 38,36" fill="var(--cristal-a)"/><polygon points="64,14 90,36 90,92 64,114" fill="var(--cristal-b)"/>
  <polygon points="64,14 90,36 64,46 38,36" fill="var(--cristal-c)"/><rect x="30" y="68" width="68" height="10" fill="var(--corte, var(--veio-surface))"/></svg>`;
const marca = () => `<span class="marca-linha">${cristal(22)}<span>Perpetual<b>Miner</b></span></span>`;
const barras = (lista) => {
  const maior = Math.max(...lista.map(([, n]) => n));
  return `<div class="barras">${lista.map(([nome, n]) => `<div class="barra-linha"><span>${nome}</span>
    <span class="barra-trilho"><span class="barra-cheio" style="display:block;width:${(n / maior * 100).toFixed(1)}%"></span></span>
    <span class="num">${fmt(n)}</span></div>`).join('')}</div>`;
};
const pilhaAnki = () => {
  const a = D.anki;
  return `<div class="pilha"><i class="maduro" style="flex:${a.maduro}"></i><i class="recente" style="flex:${a.recente}"></i><i class="novo" style="flex:${a.novo}"></i></div>
  <div class="pilha-rotulos"><span><i class="ponto"></i>Maduro <b class="num">${a.maduro}</b></span><span><i class="ponto recente"></i>Recente <b class="num">${a.recente}</b></span><span><i class="ponto novo"></i>Novo <b class="num">${a.novo}</b></span></div>`;
};

const comTotal = () => document.documentElement.dataset.total === 'dentro';
const total = (frases, termos) => (comTotal() ? [frases, 'Frases'] : [termos, 'Termos novos']);
const idiomasEmBarras = () => D.idiomas.map(([nome, frases, termos]) => [nome, comTotal() ? frases : termos]);
const porCento = ({ escolhidas, automatica }) => Math.round(escolhidas / (escolhidas + automatica) * 100);
const pilhaDeComoMinerou = (como) => {
  const escolhidas = porCento(como);
  return `<div class="pilha"><i class="maduro" style="flex:${escolhidas}"></i><i class="novo" style="flex:${100 - escolhidas}"></i></div>
  <div class="pilha-rotulos"><span><i class="ponto"></i>Você escolheu <b class="num">${escolhidas}%</b></span><span><i class="ponto novo"></i>Mineração automática <b class="num">${100 - escolhidas}%</b></span></div>`;
};
const linhaDeComoMinerou = (como) => `<b class="ouro num">${porCento(como)}%</b> das Frases você escolheu · <b class="num">${100 - porCento(como)}%</b> vieram da Mineração automática`;
const linhaDoEstudo = (e) => `<b class="ouro num">${fmt(e.amadureceram)}</b> amadureceram · <b class="num">${fmt(e.diasDeEstudo)}</b> dias de estudo · <b class="num">${fmt(e.revisoes)}</b> revisões ${SELO_DAS_REVISOES}`;

let relogioDoToast;
function avisar(texto) {
  const t = $('#toast');
  if (!t) {
    PerpetualMiner.Veio.mostrarToastDeSucesso(texto);
    return;
  }
  t.textContent = texto;
  t.classList.add('visivel');
  clearTimeout(relogioDoToast);
  relogioDoToast = setTimeout(() => t.classList.remove('visivel'), 2600);
}

const ANO = gerarAno();
const melhorMes = D.meses.indexOf(Math.max(...D.meses));
