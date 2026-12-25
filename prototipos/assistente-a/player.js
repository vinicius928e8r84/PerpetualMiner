{
  const { FALAS } = globalThis;
  const pega = id => document.getElementById(id);
  const video = pega('video'), player = pega('player'), tempo = pega('tempo'), legenda = pega('legenda');
  const TOCAR = 'M7 4l13 8-13 8z', PAUSAR = 'M6 4h4v16H6zM14 4h4v16h-4z';
  let esconder;

  const falaEm = t => FALAS.find(([de, ate]) => t >= de && t <= ate);
  function pintar() {
    const texto = falaEm(video.currentTime)?.[2] || '';
    if (legenda.textContent !== texto) legenda.textContent = texto;
    tempo.value = video.currentTime;
  }
  function pintarEstado() {
    pega('desenho').setAttribute('d', video.paused ? TOCAR : PAUSAR);
    pega('tocar').setAttribute('aria-label', video.paused ? 'Tocar' : 'Pausar');
    player.classList.toggle('tocando', !video.paused);
  }
  function mexeu() {
    player.classList.add('mexeu');
    clearTimeout(esconder);
    esconder = setTimeout(() => player.classList.remove('mexeu'), 1800);
  }
  const alternar = () => (video.paused ? video.play().catch(() => {}) : video.pause());

  video.addEventListener('click', alternar);
  pega('tocar').addEventListener('click', alternar);
  player.addEventListener('pointermove', mexeu);
  tempo.addEventListener('input', () => { video.currentTime = Number(tempo.value); });
  for (const tipo of ['timeupdate', 'seeked']) video.addEventListener(tipo, pintar);
  for (const tipo of ['play', 'pause', 'ended']) video.addEventListener(tipo, pintarEstado);
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('button, input')) return;
    const passo = { ArrowRight: 5, ArrowLeft: -5 }[e.key];
    if (e.key === ' ') alternar();
    else if (passo) video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + passo));
    else return;
    e.preventDefault();
  });
  pintarEstado();
  pintar();
}
