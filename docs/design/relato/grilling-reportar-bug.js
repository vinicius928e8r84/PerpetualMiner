'use strict';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function opcao(q,o){
  const [chave,texto,rec]=o;
  return `<label class="op${rec?' op-rec':''}"><input type="radio" name="${q}" value="${esc(texto)}" data-k="${chave}"><span>${esc(texto)} ${rec?'<span class="rec">recomendo</span>':''}</span></label>`;
}
function pergunta(n,p){
  const fig=p.fig?`<figure><iframe src="${p.fig[0]}" title="${esc(p.fig[1])}" loading="lazy"></iframe><figcaption>${esc(p.fig[1])} · <a href="${p.fig[0]}" target="_blank" rel="noopener">abrir em tela cheia</a></figcaption></figure>`:'';
  return `<section class="q" data-lavish-question="${p.id}" id="${p.id}"><h3><span class="n">${n}</span>${esc(p.t)}</h3><p class="corpo">${p.corpo}</p>${fig}<div class="ops" role="radiogroup" aria-label="${esc(p.t)}">${p.ops.map(o=>opcao(p.id,o)).join('')}</div><label class="outra">Outra resposta ou comentário (opcional)<textarea name="${p.id}-comentario" rows="2" placeholder="Escreva aqui se nenhuma serve ou se quer mudar algo"></textarea></label></section>`;
}
let contador=0;
document.getElementById('perguntas').innerHTML=SECOES.map(([num,titulo,ps])=>`<h2 class="sec"><span>${num}</span>${esc(titulo)}</h2>`+ps.map(p=>pergunta(++contador,p)).join('')).join('');
const TOTAL=contador;
const f=document.getElementById('f');
const qs=[...f.querySelectorAll('[data-lavish-question]')];
function coletar(){
  return qs.map(q=>{
    const id=q.dataset.lavishQuestion;
    const t=q.querySelector('h3').textContent.replace(/^\d+/,'').trim();
    const r=q.querySelector('input[type=radio]:checked');
    const c=q.querySelector('textarea').value.trim();
    return {id,pergunta:t,resposta:r?r.value:'',chave:r?r.dataset.k:'',comentario:c};
  });
}
function atualizar(){
  const n=coletar().filter(x=>x.resposta||x.comentario).length;
  document.getElementById('st').textContent=n+' de '+TOTAL+' respondidas';
}
f.addEventListener('change',atualizar);f.addEventListener('input',atualizar);
function texto(){
  return coletar().map(x=>x.id.toUpperCase()+' — '+x.pergunta+'\n  Resposta: '+(x.resposta||'(sem resposta)')+(x.comentario?'\n  Comentário: '+x.comentario:'')).join('\n\n');
}
document.getElementById('enviar').onclick=()=>{
  const dados=coletar();const sem=dados.filter(x=>!x.resposta&&!x.comentario).map(x=>x.id.toUpperCase());
  const msg=document.getElementById('msg');
  if(sem.length&&!confirm('Faltam respostas em: '+sem.join(', ')+'. Enviar assim mesmo? As que faltam ficam em aberto.'))return;
  if(window.lavish&&window.lavish.queuePrompt){
    window.lavish.queuePrompt('Estas são as respostas do dono às perguntas do mapa Reportar bug sem fricção. Registre cada uma como decisão no ticket de perguntas e no mapa, sem responder por ele o que ficou em aberto:\n\n'+texto(),{tag:'grilling-respostas',text:'Respostas do grilling ('+(TOTAL-sem.length)+' de '+TOTAL+')',element:f,data:{respostas:dados}});
    if(window.lavish.sendQueuedPrompts)window.lavish.sendQueuedPrompts();
    msg.textContent='Enviado ao agente.';
  }else{msg.textContent='Sem o Lavish aberto: use "Copiar respostas" e cole na conversa.';}
};
document.getElementById('copiar').onclick=async()=>{
  const msg=document.getElementById('msg');
  try{await navigator.clipboard.writeText(texto());msg.textContent='Copiado.';}
  catch(e){const t=document.createElement('textarea');t.value=texto();t.readOnly=true;t.rows=12;document.querySelector('.fim').appendChild(t);t.select();msg.textContent='Copie o texto da caixa.';}
};
atualizar();
