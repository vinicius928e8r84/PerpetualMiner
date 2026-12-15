const main = document.querySelector('main');
const dialog = document.querySelector('dialog');
const audio = document.querySelector('audio');
const url = new URL(location.href);
let variant = ['A','B','C'].includes(url.searchParams.get('variant')) ? url.searchParams.get('variant') : 'A';
let stage, connected, consent, grade, level, target, step, due, retry, timer, start;
const terms = ['barely', 'caught'];
const answers = ['por pouco', 'pegamos'];
const levels = ['Iniciante', 'Intermediário', 'Avançado'];
const notes = ['Errei', 'Difícil', 'Bom', 'Fácil'];
const intervals = ['1 min', '6 min', '10 min', '4 dias'];
const explanations = [
  ['Quase perdemos o trem, mas deu tempo.', 'Barely indica que deu tempo por muito pouco.', 'Barely + verbo indica que algo aconteceu por uma margem mínima. Compare com “almost caught”: aí perdemos o trem.'],
  ['Pegamos o trem. Deu tempo de entrar.', 'Caught é o passado de catch. Aqui é pegar um trem.', 'Em “catch a train”, catch significa conseguir embarcar a tempo. O passado é irregular: caught.']
];
const button = (action, label, style = 'contorno') => `<button data-action="${action}" class="veio-botao veio-botao--${style}">${label}</button>`;
const primary = (action, label) => button(action,label,'primario');
const link = (action,label) => button(action,label,'fantasma');
const brand = `<div class="brand"><img class="veio-marca" src="../../../veio/icones/icone.svg" alt=""><span class="veio-nome">Perpetual<b>Miner</b><span class="veio-cursor"></span></span></div>`;
const shortcut = '<kbd class="veio-kbd">Alt + S</kbd>';
const ai = '<div class="agent">✦ &nbsp; IA do PerpetualMiner</div>';
const speaker = '<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/></svg>';
const hear = () => button('audio',speaker + (audio.paused ? ' Ouvir' : ' Parar'));
function phrase(mark = true) {
  return `We ${terms.map((word,i) => mark && target === i ? `<strong class="veio-palavra">${word}</strong>` : word).join(' ')} the train.`;
}
function scene() {
  return `<figure data-tema="escuro"><img src="trem.svg" alt="Trem cruzando a serra ao anoitecer"><figcaption>${phrase()}</figcaption>${link('audio',speaker + (audio.paused ? ' Ouvir cena' : ' Parar'))}</figure>`;
}
function capture(label) {
  return `${primary('capture',label)} <small>Ou use ${shortcut} na legenda</small>`;
}
function grading() {
  return `<div class="grades">${notes.map((n,i) => button('grade'+i,`<small>${intervals[i]}</small>${n}`)).join('')}</div>`;
}
function assemblyStatus() {
  return `<p>${step < 2 ? 'Preparando o áudio…' : '✓ Áudio'} &nbsp; ${step < 3 ? 'Montando o verso…' : '✓ Cena e tradução'}</p>`;
}
function card() {
  const back = stage === 'back';
  const assembling = stage === 'making';
  return `<article class="card ${stage}">
    <div class="line"><span class="eyebrow">${back ? 'Verso' : 'Frente'} · Inglês</span>${!assembling || step >= 2 ? hear() : ''}</div>
    ${back ? `<img class="still" src="trem.svg" alt="Trem na ponte"><h2>${terms[target]} <em>· ${answers[target]}</em></h2><p>${explanations[target][level ?? 1]}</p><p class="translation">Por pouco conseguimos pegar o trem.</p>${grading()}` : `
    <h2 lang="en">${phrase(!assembling || step > 0)}</h2>
    ${assembling ? assemblyStatus() : primary('flip','Mostrar resposta')}`}
  </article>`;
}
function review() {
  if (stage === 'making') {
    const doing = ['Lendo a legenda…','Gravando a frase…','Escolhendo a cena…','Traduzindo a frase…'];
    return `<h2>${variant === 'B' ? 'Estou criando seu cartão…' : doing[step]}</h2>
      <progress max="4" value="${step + 1}"></progress><p>Termo: <b>${terms[target]}</b> ${button('swap','Trocar por “'+terms[1-target]+'”')}</p>${link('cancel','Cancelar')}`;
  }
  if (stage === 'front' || stage === 'back') {
    return `<h2>${retry ? 'Tente outra vez.' : connected ? 'Seu cartão já está no Anki.' : 'Seu primeiro cartão está pronto.'}</h2>
      <p>${stage === 'front' ? `O que “${terms[target]}” quer dizer aqui?` : 'Você acertou?'}</p>`;
  }
  return result();
}
function result() {
  const next = due <= Date.now() ? primary('again','Revisar agora') : button('again','Revisar antes');
  return `<div class="line"><b>✓ ${notes[grade]} · ${due <= Date.now() ? 'Hora de revisar' : 'Volta em '+intervals[grade]}</b>${link('undo','Desfazer nota')}</div>
    ${level == null ? `<h2>Como foi entender a explicação?</h2><div class="choices">${['Fácil','Bom','Difícil'].map((n,i)=>button('level'+(2-i),n)).join('')}</div>` :
      `<h2>${['Vou usar frases mais simples.', 'Vou manter esse nível.', 'Vou explicar com mais detalhes.'][level]}</h2><div class="line">Intermediário → ${levels[level]} ${link('restore','Desfazer')}</div><p>${explanations[target][level]}</p>`}
    <hr>${connected ? `<p>Salvei o cartão e a nota no Anki · Inglês.</p>${next}` : `<p>Para guardar sua nota e criar mais cartões, conecte o Anki.</p>${primary('connect','Guardar no Anki')} ${link('again','Revisar aqui')}`}`;
}
function content() {
  if (stage === 'intro') return '';
  if (stage === 'linking') return `<h2>${['Instalando o Anki…','Adicionando a Conexão…','Abrindo o Anki…'][step]}</h2><progress max="3" value="${step+1}"></progress>${link('stop','Cancelar')}`;
  if (stage === 'pair') return `<h2>Conectar a este Anki?</h2><p>Perfil de teste · Este computador</p>${primary('pair','Permitir conexão')} ${link('stop','Agora não')}`;
  if (stage === 'ready') return `<h2>Anki conectado.</h2><p>Separei “${terms[target]}” da legenda em inglês.</p>${capture('Criar cartão no Anki')}`;
  return review();
}
function study() {
  return ['front','back'].includes(stage) || (stage === 'making' && variant === 'A');
}
function VariantA() {
  const welcome = `<h1>Vou transformar esta legenda em um <em>cartão de estudo.</em></h1>${capture('Criar meu primeiro cartão')}`;
  return `<header>${brand}<small>Inglês → Português</small></header><section class="spread"><div>${ai}${content() || welcome}</div><div>${study() ? card() : scene()}<footer>Legenda &nbsp; → &nbsp; Cartão &nbsp; → &nbsp; Anki · Inglês</footer></div></section>`;
}
function VariantB() {
  return `<header>${brand}<small>Painel &nbsp; / &nbsp; Frases</small></header><section class="panel"><div><div class="line"><h2>Último trem</h2><span class="veio-selo">Legenda · Inglês</span></div>${scene()}</div>
    <aside>${ai}${content() || `<h2>Separei dois termos da legenda.</h2><p>Faço um cartão com a cena e a tradução em português.</p><div class="terms">${primary('capture','Estudar “'+terms[target]+'”')}${button('other','Estudar “'+terms[1-target]+'”')}</div><small>${shortcut} para “${terms[target]}”</small>`}${study() ? card() : ''}<footer>Baralho · Inglês</footer></aside></section>`;
}
function VariantC() {
  if (!connected) return `<header>${brand}<small>Inglês → Português</small></header><section class="ticket"><div class="stub" data-tema="escuro"><span class="eyebrow">Legenda · Último trem</span><h2>${phrase()}</h2>${hear()}</div><div>${ai}${content() || `<h1>Vou levar esta frase para o seu Anki.</h1>${primary('connect','Conectar Anki e criar cartão')}<small>Também instalo o Anki se faltar.</small>`}</div></section>`;
  return `<header>${brand}<small>Painel / Anki</small></header><section class="spread"><div>${ai}${content()}<footer>Baralho Inglês · Tradução em português</footer></div><div>${study() ? `<div class="phone"><div class="eyebrow">Anki · Inglês</div>${card()}</div><footer>Celular de teste · Sincronizado</footer>` : scene()}</div></section>`;
}
function render() {
  document.documentElement.dataset.tema = variant === 'C' ? 'claro' : 'escuro';
  main.className = variant;
  main.innerHTML = ({A:VariantA,B:VariantB,C:VariantC})[variant]();
  document.querySelector('nav').innerHTML = `${link('prev','←')}<b>${variant}</b>${link('next','→')}${link('reset','↻ Recomeçar')}`;
}
function reset(offset = 0) {
  clearInterval(timer);
  audio.pause();
  variant = 'ABC'[('ABC'.indexOf(variant)+offset+3)%3];
  url.searchParams.set('variant',variant);
  history.replaceState(null,'',url);
  stage = 'intro';
  connected = consent = retry = false;
  grade = level = due = null;
  target = 0;
  start = performance.now();
  render();
  window.scrollTo(0,0);
}
function popup(title,body,action,label) {
  dialog.innerHTML = `<h2 id="titulo">${title}</h2>${body}${primary(action,label)} ${link('close','Agora não')}`;
  dialog.showModal();
}
function run(next) {
  stage = next;
  step = 0;
  audio.pause();
  clearInterval(timer);
  timer = setInterval(()=>{
    step++;
    if (step === (next === 'making' ? 4 : 3)) {
      clearInterval(timer);
      stage = next === 'making' ? 'front' : 'pair';
      if (stage === 'front') console.info(variant,'Segundos até o primeiro cartão:',(performance.now()-start)/1000);
    }
    render();
  },next === 'making' ? 2500 : 1000);
}
function rate(value) {
  grade = value;
  retry = grade === 0;
  due = Date.now()+[1,6,10,5760][grade]*60000;
  stage = retry ? 'front' : 'done';
  if (!retry) setTimeout(()=>{ if (stage === 'done' && due <= Date.now()) render(); },due-Date.now()+10);
}
const actions = {
  other() { target = 1-target; actions.capture(); },
  capture() {
    if (!consent) return popup('Enviar esta frase à IA?',`<blockquote>${phrase()}</blockquote><p>O serviço do PerpetualMiner usa a frase para criar seu cartão grátis.</p><p>Quando a conversa pedir, também pode receber ajustes, frases e termos, contexto, números do Anki, registros de envios e seu caminho no produto.</p><p>O serviço só guarda contadores de uso. Chaves, logins, conta e pareamento ficam aqui.</p>`,'accept','Aceitar e criar cartão');
    run('making');
  },
  prev() { return reset(-1); },
  next() { return reset(1); },
  reset() { return reset(); },
  close() { return; },
  audio() {
    if (audio.paused) { audio.currentTime = 0; audio.play(); } else audio.pause();
  },
  accept() { consent = true; run('making'); },
  swap() { target = 1-target; },
  cancel() { clearInterval(timer); stage = connected ? 'ready' : 'intro'; },
  connect() { return popup('Preparar o Anki neste computador?', '<p>O instalador procura o Anki, instala se faltar e abre o programa com a Conexão do PerpetualMiner.</p><p>Simulação · Nenhum arquivo será instalado.</p>', 'install','Abrir instalador'); },
  install() { run('linking'); },
  stop() { clearInterval(timer); stage = grade == null ? 'intro' : 'done'; },
  pair() { connected = true; stage = grade == null ? 'ready' : 'done'; },
  flip() { stage = 'back'; },
  restore() { level = null; },
  undo() { grade = due = null; stage = 'back'; },
  again() { stage = 'front'; retry = false; },
};
function act(action) {
  if (dialog.open) dialog.close();
  if (action.startsWith('level')) level = Number(action.at(-1));
  else if (action.startsWith('grade')) rate(Number(action.at(-1)));
  else actions[action]();
  render();
}
audio.onended = render;
document.addEventListener('click',e=>{
  const b = e.target.closest('button');
  if (b) act(b.dataset.action);
});
function shortcutAction(e) {
  const arrow = new Map([['ArrowLeft','prev'],['ArrowRight','next']]);
  if (arrow.has(e.key)) return arrow.get(e.key);
  if (stage === 'front' && e.code === 'Space') return 'flip';
  if (stage === 'back' && /^[1-4]$/.test(e.key)) return 'grade'+(Number(e.key)-1);
  if (e.altKey && e.code === 'KeyS') return captureAction();
}
function captureAction() {
  if (!['intro','ready'].includes(stage)) return;
  return variant === 'C' && !connected ? 'connect' : 'capture';
}
document.addEventListener('keydown',e=>{
  if (dialog.open || e.repeat) return;
  if (e.target.matches('input,textarea,[contenteditable]')) return;
  const action = shortcutAction(e);
  if (action) { e.preventDefault(); act(action); }
});
reset();
