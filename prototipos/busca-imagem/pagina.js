'use strict';

const DADOS = JSON.parse(document.getElementById('dados').textContent);
const GUARDA = 'busca-imagem:' + DADOS.versao;
const LADOS = ['esquerda', 'direita'];
const OUTRO = { esquerda: 'direita', direita: 'esquerda' };
const el = id => document.getElementById(id);
const votos = JSON.parse(localStorage.getItem(GUARDA) || '{}');
let atual = 0;

const guardar = () => localStorage.setItem(GUARDA, JSON.stringify(votos));
const votoDe = par => votos[par.id] || { voto: null, grave: {} };
const julgados = () => DADOS.pares.filter(par => votoDe(par).voto);

function criar(nome, texto, classe) {
  const no = document.createElement(nome);
  no.textContent = texto === undefined ? '' : texto;
  if (classe) no.className = classe;
  return no;
}

function mostrarFoto(par, lado) {
  const figura = document.querySelector(`figure[data-lado="${lado}"]`);
  const foto = par[lado];
  figura.querySelector('a').href = foto.foto;
  const img = figura.querySelector('img');
  img.dataset.reserva = foto.miniatura && foto.miniatura !== foto.foto ? foto.miniatura : '';
  img.src = foto.foto;
  img.alt = `Foto da ${lado}`;
  figura.querySelector('small').textContent = '';
  figura.querySelector('input').checked = Boolean(votoDe(par).grave[lado]);
}

function tentarAReserva(img, aviso) {
  const reserva = img.dataset.reserva;
  img.dataset.reserva = '';
  if (reserva) img.src = reserva;
  else aviso.textContent = 'A foto não carregou: clique para abrir.';
}

function mostrarPar() {
  const par = DADOS.pares[atual];
  el('progresso').textContent = `Par ${atual + 1} de ${DADOS.pares.length} · julgados: ${julgados().length}`;
  el('termo').textContent = par.cartao.termo;
  el('frase').textContent = par.cartao.frase;
  LADOS.forEach(lado => mostrarFoto(par, lado));
  document.querySelectorAll('.botoes button').forEach(botao => {
    botao.classList.toggle('escolhido', botao.dataset.voto === votoDe(par).voto);
  });
  el('voltar').disabled = atual === 0;
}

function irPara(indice) {
  if (indice >= DADOS.pares.length) return revelar();
  atual = Math.max(0, indice);
  return mostrarPar();
}

function votar(voto) {
  const par = DADOS.pares[atual];
  votos[par.id] = { voto, grave: votoDe(par).grave };
  guardar();
  irPara(atual + 1);
}

function marcarGrave(lado, marcado) {
  const par = DADOS.pares[atual];
  votos[par.id] = { voto: votoDe(par).voto, grave: { ...votoDe(par).grave, [lado]: marcado } };
  guardar();
}

function lido(par) {
  const { voto, grave } = votoDe(par);
  const nova = OUTRO[par.hoje];
  const quem = { iguais: 'iguais', [nova]: 'nova', [par.hoje]: 'hoje' }[voto] || 'sem voto';
  return { quem, graveHoje: Boolean(grave[par.hoje]), graveNova: Boolean(grave[nova]) };
}

function fraseDoPlacar() {
  const lidos = julgados().filter(par => !par.mesma).map(lido);
  const conta = quem => lidos.filter(v => v.quem === quem).length;
  const graves = campo => lidos.filter(v => v[campo]).length;
  return `Pares de foto diferente julgados: ${lidos.length}. A nova ganhou em ${conta('nova')}, empatou em ${conta('iguais')} e perdeu em ${conta('hoje')}. ` +
    `Erro grave: ${graves('graveHoje')} na de hoje, ${graves('graveNova')} na nova.`;
}

function encherLinhas() {
  const corpo = el('linhas');
  corpo.replaceChildren();
  DADOS.pares.forEach((par, i) => {
    const v = lido(par);
    const tr = criar('tr');
    const nova = OUTRO[par.hoje];
    tr.append(criar('td', String(i + 1)), criar('td', `${par.cartao.termo} (${par.cartao.id})`), criar('td', par.cartao.classe),
      criar('td', par.mesma ? `${v.quem} (mesma foto)` : v.quem), criar('td', v.graveHoje ? 'sim' : 'não'), criar('td', v.graveNova ? 'sim' : 'não'),
      criar('td', `${par[par.hoje].nota ?? '–'} · ${par[nova].nota ?? '–'}`));
    corpo.append(tr);
  });
}

function encherCreditos() {
  const lista = el('creditos');
  lista.replaceChildren();
  DADOS.pares.forEach((par, i) => {
    const li = criar('li', `Par ${i + 1}: `);
    LADOS.forEach((lado, j) => {
      const a = criar('a', `${lado}: ${par[lado].titulo || 'sem título'} (${par[lado].licenca || 'licença na página'})`);
      a.href = par[lado].pagina || par[lado].foto;
      a.target = '_blank';
      a.rel = 'noopener';
      li.append(a, criar('span', j ? '' : ' · '));
    });
    lista.append(li);
  });
}

function revelar() {
  const faltam = DADOS.pares.length - julgados().length;
  if (faltam && !window.confirm(`Faltam ${faltam} pares. O resultado mostra qual foto é qual. Ver mesmo assim?`)) return;
  el('placar').textContent = fraseDoPlacar();
  encherLinhas();
  encherCreditos();
  el('copiar').value = [`Busca de imagem (#1043), voto do dono. ${fraseDoPlacar()}`, `Votos: ${JSON.stringify(votos)}`].join('\n');
  el('julgar').hidden = true;
  el('resultado').hidden = false;
  window.scrollTo(0, 0);
}

function ligar() {
  document.querySelectorAll('.botoes button').forEach(botao => botao.addEventListener('click', () => votar(botao.dataset.voto)));
  document.querySelectorAll('figure').forEach(figura => {
    figura.querySelector('input').addEventListener('change', e => marcarGrave(figura.dataset.lado, e.target.checked));
    figura.querySelector('img').addEventListener('error', e => tentarAReserva(e.target, figura.querySelector('small')));
  });
  el('voltar').addEventListener('click', () => irPara(atual - 1));
  el('revelar').addEventListener('click', revelar);
  el('continuar').addEventListener('click', () => { el('resultado').hidden = true; el('julgar').hidden = false; irPara(Math.min(atual, DADOS.pares.length - 1)); });
  const primeiro = DADOS.pares.findIndex(par => !votoDe(par).voto);
  irPara(primeiro < 0 ? DADOS.pares.length - 1 : primeiro);
}

ligar();
