const B = new URLSearchParams(location.search).get('variant') === 'B';
const $ = s => document.querySelector(s);
document.body.classList.toggle('B', B);
$('nav span').textContent = B ? 'B · Comparação' : 'A · Conquista';
for (const a of document.querySelectorAll('nav a')) a.href = '?variant=' + (B ? 'A' : 'B');
onkeydown = e => { if (['ArrowLeft','ArrowRight'].includes(e.key)) $('nav a').click(); };
$('#saldo').innerHTML = B ? `<strong>Frases mineradas</strong><div class="barra"><small>Anterior</small><i style="width:62.5%"></i>15</div><div class="barra"><small>Atual</small><i></i>24</div>` : '<strong>24 Frases mineradas</strong><br><span>9 a mais que na semana passada</span>';
const quadros = [ ['84','palavras ficaram Maduras','Inglês · 2026'], ['19','dias seguidos de estudo','Maior sequência · 2026'], ['312','Cartões chegaram ao Anki','Inglês · 2026'] ];
if (B) [quadros[0],quadros[1]] = [quadros[1],quadros[0]];
let i = 0;
function cartaz() {
  const c = document.createElement('canvas'); c.width = 700; c.height = 670;
  const ctx = c.getContext('2d'); const cor = nome => getComputedStyle(document.body).getPropertyValue('--veio-'+nome).trim();
  ctx.fillStyle = cor('bg'); ctx.fillRect(0,0,c.width,c.height);
  function linha(t,y,tamanho,corTexto) {ctx.fillStyle=cor(corTexto);ctx.font=`700 ${tamanho}px Manrope`;ctx.fillText(t,44,y);}
  linha('SEU ANO MINERADO',75,38,'text'); linha('2026   /   INGLÊS',134,24,'muted');
  quadros.forEach(([n,r],j)=>{linha(n,235+150*j,80,'accent');linha(r,278+150*j,30,'text');});
  return c;
}
function mostrar() {
  const fim = i === quadros.length;
  if (fim) $('#quadro').replaceChildren(cartaz());
  else {const [n,r,apoio] = quadros[i]; $('#quadro').innerHTML=`<b>${n}</b><h3>${r}</h3><small>${apoio} · desde 1º de janeiro</small>`;}
  $('#indice').textContent = `0${i+1} / 04`;
  $('#passo').textContent = fim ? 'Baixar imagem' : i === 2 ? 'Ver imagem do ano' : 'Próximo quadro →';
}
$('#passo').onclick = () => {if (i<3) {i++;mostrar();return;} const a=document.createElement('a');a.href=$('canvas').toDataURL();a.download='seu-ano-minerado.png';a.click();};
mostrar();
