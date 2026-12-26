'use strict';

{
  const video = document.getElementById('video');
  const legenda = document.getElementById('legenda');
  const pintar = () => {
    const t = video.currentTime;
    const fala = RESPOSTAS_DE_EXEMPLO.falas.find(([de, ate]) => t >= de && t < ate);
    const texto = fala ? fala[2] : '';
    if (legenda.textContent !== texto) legenda.textContent = texto;
  };
  video.addEventListener('timeupdate', pintar);
  video.addEventListener('seeked', pintar);
}
