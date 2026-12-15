// Perfil fictício, 7 de dezembro de 2026. Não lê a extensão.
const raiz = document.querySelector('main');
let B = new URLSearchParams(location.search).get('variant') === 'B';
let tela = 'Sua semana', idioma = 0, dia = -1, pergunta = -1, verso = false;
let etapa = 0, marco = -1, serie = false;
const ano = 'Seu ano minerado';
const abas = ['Frases', 'Sua semana', ano, 'Novembro', 'Marcos'];
const idiomas = ['Inglês', 'Russo'];
const perfis = [
  {dias:[4,6,2,8,3,11,5], anterior:27, anki:34, maduras:468, novas:9,
   serie:'Night Shift', canal:'Field Notes', assunto:'Emergências', ilha:'42 de 50',
   frase:'We need a stretcher here.', termo:'stretcher', sentido:'maca',
   dica:'Na próxima cena de hospital, procure como pedem ajuda.',
   duvida:'Por que “a stretcher”?', resposta:'Stretcher é uma maca. Como dá para contar macas e ainda não sabemos qual, vai “a”. Para a maca que já está na sala, seria “the stretcher”.',
   erro:'Você errou ward em 3 de 5 revisões. Em “the children’s ward”, é a ala infantil, não o hospital inteiro.', custo:'0,24 (R$ 1,37)'},
  {dias:[1,3,2,0,4,5,2], anterior:14, anki:15, maduras:164, novas:4,
   serie:'Последний поезд', canal:'Город', assunto:'Viagens', ilha:'23 de 29',
   frase:'Где мой билет?', termo:'билет', sentido:'passagem',
   dica:'Na próxima cena na estação, procure como perguntam pelo horário.',
   duvida:'Por que “мой билет”?', resposta:'Билет é masculino, então “minha passagem” vira “мой билет”. Com um nome feminino, como сумка (bolsa), use моя сумка.',
   erro:'Você errou путь em 2 de 4 revisões. Na estação, “второй путь” é a segunda via, onde o trem para.', custo:'0,11 (R$ 0,63)'}
];
function botao(rotulo, acao, tipo='fantasma', ativo=false) {
  return `<button class="veio-botao veio-botao--${tipo}" ${ativo?'aria-pressed="true"':''} onclick="${acao}">${rotulo}</button>`;
}
function abrir(nome) {
  tela=nome; etapa=0; marco=-1; serie=false; verso=false; pergunta=dia=-1;
  aviso.hidden=true;
  desenhar(); scrollTo(0,0);
}
function alternar() {
  B=!B;
  const url=new URL(location.href);
  url.searchParams.set('variant',B?'B':'A');
  history.replaceState(null,'',url);
  desenhar();
}
function notificar() {
  aviso.hidden=!aviso.hidden;
  aviso.innerHTML=`<div class="linha"><small>Google Chrome · PerpetualMiner</small>${botao('Fechar','aviso.hidden=true')}</div>
    <strong>Sua semana está pronta</strong><p>49 cartões chegaram ao Anki.</p>${botao('Ver minha semana',"selo.hidden=true;abrir('Sua semana')",'primario')}`;
}
function atualizarNavegacao() {
  document.documentElement.dataset.tema=B?'claro':'escuro';
  document.body.className=B?'memoria':'pulso';
  variante.textContent=B?'B · Lembrança':'A · Ritmo';
  menu.innerHTML=abas.map(nome=>botao(nome,`abrir('${nome}')`,'fantasma',nome===tela)).join('');
}
function desenhar() {
  atualizarNavegacao();
  if(abas.indexOf(tela)>1) return retrospectiva();
  const p=perfis[idioma];
  const total=p.dias.reduce((s,n)=>s+n);
  const destaque=p.frase.replace(p.termo,`<mark>${p.termo}</mark>`);
  const saldo=`${total-p.anterior} a mais que na semana anterior`;
  const tutor=pergunteAoTutor(p);
  const fontes=`<div class="fontes"><div><small>Mais minerados</small><b>${p.serie} · ${idioma?8:18}</b>${p.canal} · ${idioma?5:12}</div><div><small>Seu ponto forte</small><b>${p.assunto}</b>${p.ilha} termos maduros</div></div>`;
  const dados=`<div class="dados"><div><strong>${total}</strong> frases mineradas<small>${saldo}</small></div><div><strong>${p.anki}</strong> cartões no Anki<small>nesta semana</small></div><div><strong>${p.maduras}</strong> palavras maduras<small>hoje · +${p.novas} nesta semana</small></div></div>`;
  raiz.innerHTML=`<div class="linha topo"><div><small>30 nov — 6 dez 2026</small><h1>${tela}</h1></div><div>${idiomas.map((nome,i)=>botao(nome,`idioma=${i};abrir('${tela}')`,'fantasma',i===idioma)).join('')}</div></div>
    ${tela==='Frases'?'':B?VariantB(p,destaque,dados+fontes,tutor):VariantA(p,dados,fontes,tutor)}
    ${listaDeFrases(destaque,p)}`;
  paisagem(document.querySelector('.convite canvas'));
}
function listaDeFrases(destaque,p){
  return `    <div class="linha lista"><h3>${tela==='Frases'?'Últimas frases':'Última frase'}</h3>${tela==='Frases'?botao('Ver minha semana',`abrir('Sua semana')`,'contorno'):botao('Recolher semana',`abrir('Frases')`)}</div>
    <details><summary>${destaque} <small>${p.serie}</small></summary>${p.termo} · ${p.sentido}</details>
    ${tela==='Frases'?`<details><summary>${idioma?'Это наш поезд.':'Move him to the ward.'} <small>${p.canal}</small></summary>${idioma?'поезд · trem':'ward · ala'}</details>`:''}`;
}
function pergunteAoTutor(p){
  const perguntas=[
    ['Onde travei?',p.erro], [p.duvida,p.resposta],
    ['O que amadureceu?',`Nesta semana, ${p.novas} palavras passaram a ter intervalo de pelo menos 21 dias no Anki. Uma delas foi ${p.termo} (${p.sentido}).`],
    ['Quanto gastei?',`Os envios de ${idiomas[idioma].toLowerCase()} da semana custaram US$ ${p.custo}.`],
    ['Quanto tempo assisti?','Não sei. Tenho as datas das frases, mas não a duração dos vídeos que você assistiu.']
  ];
  return `<div class="tutor"><h3>Pergunte ao tutor</h3><div class="opcoes">${perguntas.map(([q],i)=>botao(q,`responder(${i})`,'contorno',i===pergunta)).join('')}</div>
    ${pergunta<0?'':`<div id="resposta" role="status"><b>${perguntas[pergunta][0]}</b><p>${perguntas[pergunta][1]}</p>${botao('Fechar resposta','responder(-1)')}</div>`}</div>`;
}
function responder(i){pergunta=pergunta===i?-1:i;desenhar();document.querySelector('#resposta')?.scrollIntoView({block:'nearest'});}
function convite(){return `<div class="convite"><canvas width="900" height="600"></canvas><div><small>2026</small><h2>Seu ano minerado</h2>${botao('Ver meu ano →',`abrir('${ano}')`,'primario')}</div></div>`;}
function VariantA(p,dados,fontes,tutor){
  const dias=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  return `<section class="grade"><article>${dados}<div class="grafico">${p.dias.map((n,i)=>botao(`<b>${n}</b><i style="height:${4+n*5}px"></i>${dias[i]}`,`dia=dia===${i}?-1:${i};desenhar()`,'fantasma',i===dia)).join('')}</div>
    ${dia<0?'':`<p>${['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'][dia]}, ${dia?dia+' de dezembro':'30 de novembro'} · ${p.dias[dia]} frases em ${idiomas[idioma].toLowerCase()}</p>`}
    ${fontes}<p class="dica">${p.dica}</p>${tutor}</article>${convite()}</section>`;
}
function VariantB(p,destaque,estatisticas,tutor){
  return `<article class="folha"><div><small>Uma das ${p.novas} palavras que amadureceram</small><h2>${verso?p.sentido:destaque}</h2>
    ${botao(verso?'Voltar à frase':'Ver significado',`verso=!verso;desenhar()`,'contorno')}<p class="dica">${p.dica}</p>${tutor}</div><div>${estatisticas}</div></article>${convite()}`;
}
window.onkeydown=e=>{
  if(e.target.matches('input,textarea,select,[contenteditable]'))return;
  if(['ArrowRight','ArrowLeft'].includes(e.key))alternar();
  if(e.key==='Escape'){if(!aviso.hidden)aviso.hidden=true;else abrir('Sua semana');}
};
desenhar();
