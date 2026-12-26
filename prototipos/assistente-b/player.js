'use strict';
{
  const video = document.querySelector('video');
  const legenda = document.querySelector('.caption-text');
  const comecar = document.querySelector('.comecar');
  const alternar = () => (video.paused ? video.play().catch(() => {}) : video.pause());
  const pintar = () => {
    const fala = Gravadas.FALAS.find(f => video.currentTime >= f.de && video.currentTime < f.ate)?.fala || '';
    if (legenda.textContent !== fala) legenda.textContent = fala;
  };
  video.addEventListener('click', alternar);
  comecar.addEventListener('click', alternar);
  video.addEventListener('play', () => { comecar.hidden = true; });
  document.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); alternar(); }
    if (e.key === 'ArrowLeft') video.currentTime -= 5;
    if (e.key === 'ArrowRight') video.currentTime += 5;
  });
  setInterval(pintar, 80);
  for (const nome of ['seeked', 'pause']) video.addEventListener(nome, pintar);
}
