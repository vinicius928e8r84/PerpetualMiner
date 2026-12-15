'use strict';

const DADOS = JSON.parse(document.getElementById('dados').textContent);
const GUARDA = 'benchmark-da-foto:' + DADOS.versao;
const LADOS = ['esquerda', 'direita'];
const OUTRO = { esquerda: 'direita', direita: 'esquerda' };
const el = id => document.getElementById(id);
const votos = JSON.parse(localStorage.getItem(GUARDA) || '{}');
let atual = 0;

const guardar = () => localStorage.setItem(GUARDA, JSON.stringify(votos));
const votoDe = par => votos[par.id] || { voto: null, grave: {} };
const julgados = pares => pares.filter(par => votoDe(par).voto);
const numero = (valor, casas) => valor.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const dinheiro = usd => `US$ ${numero(usd * 1000, 2)} (R$ ${numero(usd * 1000 * DADOS.real_por_dolar, 2)})`;

function criar(nome, texto, classe) {
  const no = document.createElement(nome);
  no.textContent = texto === undefined ? '' : texto;
  if (classe) no.className = classe;
  return no;
}

function mostrarFoto(par, lado) {
  const figura = document.querySelector(`figure[data-lado="${lado}"]`);
  const foto = par[lado];
  figura.querySelector('a').href = foto.original || foto.miniatura;
  const img = figura.querySelector('img');
  img.dataset.reserva = foto.original || '';
  img.src = foto.miniatura;
  img.alt = `Foto da ${lado}`;
  figura.querySelector('small').textContent = '';
  figura.querySelector('input').checked = Boolean(votoDe(par).grave[lado]);
}

function tentarAOriginal(img, aviso) {
  const reserva = img.dataset.reserva;
  img.dataset.reserva = '';
  if (reserva) img.src = reserva;
  else aviso.textContent = 'A foto não carregou: clique para abrir a página dela.';
}

function mostrarPar() {
  const par = DADOS.pares[atual];
  el('progresso').textContent = `Par ${atual + 1} de ${DADOS.pares.length} · julgados: ${julgados(DADOS.pares).length}`;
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

function doLadoDaBarata(par) {
  const { voto, grave } = votoDe(par);
  const barata = OUTRO[par.hoje];
  const quem = { iguais: 'iguais', [barata]: 'barata', [par.hoje]: 'hoje' }[voto];
  return { quem, grave: Boolean(grave[barata]), discorda: Boolean(par.forte) && par.forte !== quem };
}

function placar(combinacao) {
  const pares = DADOS.pares.filter(par => par.combinacao === combinacao);
  const lidos = julgados(pares).map(doLadoDaBarata);
  const bons = lidos.filter(v => v.quem !== 'hoje').length;
  const graves = lidos.filter(v => v.grave).length;
  const taxa = lidos.length ? bons / lidos.length : 0;
  return {
    pares: pares.length, julgados: lidos.length, bons, graves, taxa,
    discordancias: lidos.filter(v => v.discorda).length,
    passou: lidos.length > 0 && taxa >= DADOS.regua.empata_ou_ganha && graves === 0,
  };
}

function celulasDoDono(p) {
  const falta = p.julgados < p.pares ? ` (faltam ${p.pares - p.julgados})` : '';
  const passou = criar('td', p.passou ? 'passou' : 'não passou', p.passou ? 'sim' : 'nao');
  return [
    criar('td', `${p.bons} de ${p.julgados}${falta} · ${numero(p.taxa * 100, 0)}%`),
    criar('td', String(p.graves)),
    p.julgados ? passou : criar('td', 'sem voto'),
  ];
}

function celulasDosNumeros(linha) {
  return [
    criar('td', linha.forte_texto),
    criar('td', `${linha.sem_foto} de ${linha.cartoes}`),
    criar('td', dinheiro(linha.usd_do_juiz)),
    criar('td', dinheiro(linha.usd_com_a_geracao)),
  ];
}

function linhaDaTabela(linha, celulasDoMeio, classe) {
  const tr = criar('tr', '', classe);
  tr.append(criar('td', linha.nome), ...celulasDoMeio, ...celulasDosNumeros(linha));
  return tr;
}

function encherFinalistas() {
  const corpo = el('finalistas');
  corpo.replaceChildren();
  DADOS.finalistas.forEach(linha => corpo.append(linhaDaTabela(linha, celulasDoDono(placar(linha.id)))));
  const vazias = [criar('td', 'é a de hoje'), criar('td', '–'), criar('td', '–')];
  corpo.append(linhaDaTabela(DADOS.linha_de_base, vazias, 'base'));
}

function encherTodas() {
  const corpo = el('todas');
  corpo.replaceChildren();
  DADOS.combinacoes.forEach(linha => corpo.append(linhaDaTabela(linha, [criar('td', linha.situacao)])));
}

function encherCreditos() {
  const lista = el('creditos');
  lista.replaceChildren();
  DADOS.creditos.forEach(c => {
    const li = criar('li', `Par ${c.par}: `);
    LADOS.forEach((lado, i) => {
      const a = criar('a', `${lado}: ${c[lado].titulo || 'sem título'}${c[lado].atribuicao ? ' (' + c[lado].atribuicao + ')' : ''}`);
      a.href = c[lado].pagina || c[lado].miniatura;
      a.target = '_blank';
      a.rel = 'noopener';
      li.append(a, criar('span', i ? '' : ' · '));
    });
    lista.append(li);
  });
}

function encherBuscas() {
  const corpo = el('buscas');
  corpo.replaceChildren();
  DADOS.buscas.forEach(busca => {
    const tr = criar('tr');
    tr.append(criar('td', busca.nome), criar('td', `${busca.sem_foto} de ${busca.cartoes}`), criar('td', numero(busca.fotos_por_cartao, 1)));
    corpo.append(tr);
  });
}

function fraseDoControle() {
  const controle = julgados(DADOS.pares.filter(par => par.combinacao === 'controle'));
  const iguais = controle.filter(par => votoDe(par).voto === 'iguais').length;
  return `Pares de controle (a foto de hoje dos dois lados): "iguais" em ${iguais} de ${controle.length} julgados.`;
}

function textoParaCopiar() {
  const cabeca = DADOS.simulado ? 'SIMULADO: as escolhas dos juízes e os custos não são medidos.' : 'Rodada paga.';
  const linhas = DADOS.finalistas.map(linha => {
    const p = placar(linha.id);
    const passou = p.passou ? 'passou' : 'não passou';
    return `- ${linha.nome}: empatou ou ganhou em ${p.bons} de ${p.julgados}; erros graves: ${p.graves}; ${passou}; discordou do juiz forte em ${p.discordancias}.`;
  });
  return [`Benchmark da foto (#1043), julgamento do dono. ${cabeca}`, ...linhas, fraseDoControle(), `Votos: ${JSON.stringify(votos)}`].join('\n');
}

function revelar() {
  const faltam = DADOS.pares.length - julgados(DADOS.pares).length;
  const aviso = `Faltam ${faltam} pares. O resultado mostra qual combinação está em cada par. Ver mesmo assim?`;
  if (faltam && !window.confirm(aviso)) return;
  encherFinalistas();
  encherTodas();
  encherBuscas();
  encherCreditos();
  el('controle').textContent = fraseDoControle();
  el('copiar').value = textoParaCopiar();
  el('julgar').hidden = true;
  el('resultado').hidden = false;
  window.scrollTo(0, 0);
}

function voltarAoJulgamento() {
  el('resultado').hidden = true;
  el('julgar').hidden = false;
  irPara(Math.min(atual, DADOS.pares.length - 1));
}

function semPares() {
  el('julgar').hidden = true;
  el('sem-pares').hidden = false;
  revelar();
}

function ligar() {
  document.querySelectorAll('.botoes button').forEach(botao => botao.addEventListener('click', () => votar(botao.dataset.voto)));
  document.querySelectorAll('figure').forEach(figura => {
    figura.querySelector('input').addEventListener('change', e => marcarGrave(figura.dataset.lado, e.target.checked));
    figura.querySelector('img').addEventListener('error', e => tentarAOriginal(e.target, figura.querySelector('small')));
  });
  el('voltar').addEventListener('click', () => irPara(atual - 1));
  el('revelar').addEventListener('click', revelar);
  el('continuar').addEventListener('click', voltarAoJulgamento);
  if (!DADOS.pares.length) return semPares();
  const primeiro = DADOS.pares.findIndex(par => !votoDe(par).voto);
  return irPara(primeiro < 0 ? DADOS.pares.length - 1 : primeiro);
}

ligar();
