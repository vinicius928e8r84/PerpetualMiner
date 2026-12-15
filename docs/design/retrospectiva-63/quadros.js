// A mesma página que se vê é o PNG. As frases ficam só nos quadros anteriores.
const marcos=[['100','frases mineradas','8 fev'],['1.000','frases mineradas','21 ago'],['500','palavras maduras','18 set'],['1','ano de uso','7 dez']];
function quadros(resumo=false){
  const mes=tela==='Novembro';
  if(marco>=0)return [[...marcos[marco],['A primeira centena começou com “aisle”.','A milésima foi “Где выход?”.','A palavra de número 500 foi “harbor”.','De “aisle” a “билет”.'][marco]]];
  const dados = mes ? dadosDoMes() : dadosDoAno();
  if(!mes || resumo) return dados;
  dados[0][2]+=' · 632 maduras hoje';
  dados[1][2]+=' · 104 cartões recebidos';
  dados[2][2]+=' · Recorde: 17 frases no dia 14';
  dados[4][2]='70% das frases por escolha · 30% por mineração automática';
  return [dados[0],dados[1],dados[2],dados[4],dados[7]];
}
function dadosDoMes(){
  return [
    ['36','palavras amadureceram','25 em inglês · 11 em russo','“Ward” virou uma palavra madura.'],
    ['21','dias de estudo','577 revisões no Anki','Você voltou ao Anki em 7 de cada 10 dias.'],
    ['8','dias seguidos minerando','9 a 16 de novembro','Uma semana inteira e mais um dia.'],
    ['17','frases no melhor dia','14 de novembro','Era sábado. Você minerou até o fim do episódio.'],
    ['68','termos novos','46 em inglês · 22 em russo','De “pulse” a “ward”.'],
    ['104','cartões chegaram ao Anki','72 em inglês · 32 em russo','Um deles foi “Где выход?”.'],
    ['70%','das frases você escolheu','30% por mineração automática','Na frase “Где мой билет?”, você escolheu билет.'],
    ['Night Shift','série mais minerada',`Filme: Off Duty · Canal: Field Notes`,'A palavra do episódio foi “ward”.'],
    ['632','palavras maduras hoje','468 em inglês · 164 em russo','“Билет” já tem intervalo de 24 dias no Anki.']
  ];
}
function dadosDoAno(){
  return [
    ['412','palavras amadureceram','301 em inglês · 111 em russo','Em janeiro, “aisle” era nova. Hoje, é madura.'],
    ['238','dias de estudo','6.820 revisões no Anki','Você estudou em quase dois de cada três dias.'],
    ['24','dias seguidos minerando','3 a 26 de agosto','Agosto teve sua maior sequência.'],
    ['39','frases no melhor dia','22 de agosto','Foi no meio da sua maior sequência.'],
    ['819','termos novos','572 em inglês · 247 em russo','De “aisle” a “stretcher”.'],
    ['1.284','cartões chegaram ao Anki','918 em inglês · 366 em russo','“We need a stretcher here.” foi um deles.'],
    ['62%','das frases você escolheu','38% por mineração automática','Na frase “Где мой билет?”, você escolheu билет.'],
    ['Night Shift','série mais minerada',`Filme: Off Duty · Canal: Field Notes`,'Foi lá que apareceu “stretcher”.'],
    ['632','palavras maduras hoje','468 em inglês · 164 em russo','“Билет” já tem intervalo de 24 dias no Anki.']
  ];
}
function retrospectiva(){
  if(tela==='Marcos'&&marco<0){
    raiz.innerHTML=`<div class="topo"><small>Desde 7 dez 2025</small><h1>Seus marcos</h1></div><article>${marcos.map(([n,t,d],i)=>botao(`${d} · ${n} ${t} →`,`marco=${i};desenhar()`,'bloco')).join('')}</article>`;
    return;
  }
  const lista=quadros(), fim=etapa===lista.length;
  const {titulo,periodo}=cabecalho();
  raiz.innerHTML=topo(titulo,periodo,lista)+(fim?paginaFinal(titulo):quadro(lista[etapa]))+acoes(fim,lista.length);
  if(fim) imprimir(periodo,quadros(true));
  else paisagem(document.querySelector('.quadro canvas'));
}
function cabecalho(){
  if(marco>=0)return {titulo:'Seu marco',periodo:'7 dez 2025 — '+marcos[marco][2]+' 2026'};
  if(tela===ano)return {titulo:ano,periodo:'1 jan 2026 — 7 dez 2026'};
  return {titulo:'Seu mês minerado',periodo:'1 nov 2026 — 30 nov 2026'};
}
function topo(titulo,periodo,lista){
  const passos=Array.from({length:lista.length+1},(_,i)=>botao(`<span>${i===lista.length?'Imagem':i+1}</span>`,`ir(${i})`,'fantasma',i===etapa)).join('');
  return `<div class="linha topo"><div><small>${periodo}</small><h1>${titulo}</h1></div>${botao(marco>=0?'Todos os marcos':'Voltar à semana',`abrir('${marco>=0?'Marcos':'Sua semana'}')`,'contorno')}</div>
    <div class="passos">${passos}</div>`;
}
function quadro([numero,legenda,detalhe,memoria]){
  const contar=`<div class="contar"><strong class="${numero==='Night Shift'?'nome':''}">${numero}</strong><h2>${legenda}</h2><p>${detalhe}</p></div>`;
  return `<article class="quadro" onclick="ir(${etapa+1})">${etapa===0?'<span class="festa" aria-hidden="true">✦</span>':''}${B?`<div class="lembranca"><small>${idiomas.join(' · ')}</small><h2>${memoria}</h2></div>${contar}`:`<canvas width="1350" height="650"></canvas>${contar}`}</article>`;
}
function paginaFinal(titulo){
  return `<section class="final"><canvas id="poster" width="1080" height="1350" aria-label="${titulo} em números"></canvas><div><h2>Sua imagem</h2><p>Inglês · Russo</p>
      ${marco<0?`<label><input class="veio-checkbox" type="checkbox" ${serie?'checked':''} onchange="serie=this.checked;desenhar()"> Incluir a série Night Shift</label>`:''}
      ${botao('Baixar imagem ↓','baixar()','primario')}${botao('Ver de novo','ir(0)')}</div></section>`;
}
function acoes(fim,total){
  return `    <div class="linha acoes">${etapa?botao('← Anterior',`ir(${etapa-1})`):'<span></span>'}
    ${fim?'':botao(etapa===total-1?'Ver imagem →':'Próximo →',`ir(${etapa+1})`,'primario')}</div>`;
}
function ir(i){etapa=i;desenhar();scrollTo(0,0);}
function baixar(){
  const link=document.createElement('a');
  link.download=`PerpetualMiner-${tela}.png`;
  link.href=document.querySelector('#poster').toDataURL();link.click();
}
const cor=nome=>getComputedStyle(document.documentElement).getPropertyValue('--veio-'+nome).trim();
function paisagem(canvas){
  if(!canvas)return;
  const ctx=canvas.getContext('2d'), w=canvas.width,h=canvas.height;
  ctx.fillStyle=cor('surface');ctx.fillRect(0,0,w,h);
  ceu(ctx,w,h);
  for(let j=0;j<4;j++){
    ctx.beginPath();ctx.moveTo(0,h);
    for(let i=0;i<=36;i++){
      const x=i/36, y=.56+.115*j+.085*Math.sin(12*x+j*2)+.04*Math.sin(i*53+j)+.09*(1-x);
      ctx.lineTo(x*w,h*y);
    }
    ctx.lineTo(w,h);ctx.closePath();ctx.fillStyle=cor('bg');ctx.fill();
    ctx.fillStyle=cor('accent');ctx.globalAlpha=[.6,.32,.14,.035][j];ctx.fill();
    ctx.globalAlpha=.7;ctx.strokeStyle=cor('accent');ctx.stroke();ctx.globalAlpha=1;
  }
  if(canvas.closest('.quadro')){
    const sombra=ctx.createLinearGradient(0,0,w*.7,0);
    sombra.addColorStop(0,cor('surface'));sombra.addColorStop(1,'transparent');
    ctx.fillStyle=sombra;ctx.fillRect(0,0,w,h);
  }
}
function ceu(ctx,w,h){
  ctx.save();ctx.translate(w*.76,h*.48);
  ctx.strokeStyle=cor('accent-text');ctx.fillStyle=cor('accent');
  for(let i=0;i<16;i++){
    ctx.globalAlpha=i===0?1:.36-i*.018;ctx.beginPath();
    ctx.arc(0,0,h*(.18+i*.033),0,Math.PI*2);i?ctx.stroke():ctx.fill();
  }
  ctx.restore();
  for(let i=0;i<92;i++){
    ctx.fillStyle=cor('text');ctx.globalAlpha=(i%8)*.1;
    ctx.fillRect((i*97)%w,((i*i*31)%h)*.7,2+i%3,2+i%3);
  }
  ctx.globalAlpha=1;
}
function fundoDoPoster(canvas,ctx){
    ctx.fillStyle=cor('surface');ctx.fillRect(0,0,1080,1350);
    if(!B){ctx.save();ctx.scale(1,.52);paisagem(canvas);ctx.restore();}
    else{
      ctx.fillStyle=cor('accent');ctx.fillRect(0,0,1080,16);
      ctx.save();ctx.translate(844,350);ctx.rotate(.23);
      for(let i=1;i<=16;i++){
        ctx.rotate(.07);ctx.strokeStyle=cor('accent');ctx.lineWidth=4;ctx.strokeRect(-11*i,-11*i,22*i,22*i);
      }ctx.restore();
    }
}
function numerosDoPoster(lista,texto){
      const linhas=B?[[0,'palavras amadureceram'],[4,'termos novos'],[5,'cartões no Anki'],[2,'dias seguidos minerando']]:[[1,'dias de estudo'],[2,'dias seguidos minerando'],[4,'termos novos'],[5,'cartões no Anki']];
      linhas.forEach(([i,t],k)=>{
        const x=B?66:66+480*(k%2),y=B?730+117*k:844+176*Math.floor(k/2);
        texto(lista[i][0],x,y,[64,'accent-text','mono']);texto(t,B?320:x,B?y:y+52,34);
      });
      if(serie)texto('Série mais minerada · Night Shift',66,1188,36);
}
function imprimir(periodo,lista){
  const canvas=document.querySelector('#poster'),ctx=canvas.getContext('2d');
  const pintar=()=>{
    if(!canvas.isConnected)return;
    const texto=(t,x,y,estilo)=>{
      const [tam,token='text',tipo='ui']=Array.isArray(estilo)?estilo:[estilo];
      ctx.font=`800 ${tam}px ${cor('fonte-'+tipo)}`;ctx.fillStyle=cor(token);ctx.fillText(t,x,y,940);
    };
    fundoDoPoster(canvas,ctx);
    texto('PerpetualMiner',66,90,40);texto(periodo,66,156,[32,'muted','mono']);
    const principal=marco>=0?lista[0]:lista[B?1:0];
    texto(principal[0],56,382,[190,'accent-text','mono']);
    texto(principal[1],66,452,42);texto('Inglês  /  Russo',66,526,32);
    if(marco<0)numerosDoPoster(lista,texto);
    else texto('◆',66,1050,[230,'accent-text']);
    texto(marco>=0?'Meu marco':tela===ano?'Meu ano minerado':'Meu mês minerado',66,1280,48);
  };
  pintar();document.fonts.ready.then(pintar);
}
