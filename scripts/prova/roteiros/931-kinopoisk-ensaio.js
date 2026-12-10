'use strict';

const FALAS = ['Where are you going tonight?', 'I told you, the money is in the car.', 'Nobody leaves this city alive.'];

const VITRINE = `<!doctype html><html lang="ru"><head><title>Кинопоиск</title></head>
<body><main><a href="/film/ensaio">Брат · Бесплатно</a></main></body></html>`;

const FILME = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>Брат — Кинопоиск</title>
<style>
  body { margin: 0; background: #000; color: #fff; font-family: sans-serif; }
  .player { position: relative; width: 960px; height: 540px; margin: 20px auto; }
  video { width: 100%; height: 100%; background: #123; }
  [data-tid="Subtitles"] { position: absolute; left: 0; right: 0; bottom: 60px; text-align: center; font-size: 28px; }
  .controles { position: absolute; right: 12px; bottom: 12px; }
  .menu { position: absolute; right: 12px; bottom: 52px; background: #222; padding: 8px; }
</style></head>
<body>
<h1 data-tid="title">Брат</h1>
<button id="assistir">Смотреть</button>
<script>
  const FALAS = ${JSON.stringify(FALAS)};
  document.getElementById('assistir').addEventListener('click', () => {
    const player = document.createElement('div');
    player.className = 'player';
    player.innerHTML = '<video muted></video><div class="controles"><button data-tid="SubtitlesButton" aria-label="Субтитры">Субтитры</button></div>';
    document.body.append(player);
    const tela = document.createElement('canvas');
    tela.width = 320; tela.height = 180;
    const pincel = tela.getContext('2d');
    setInterval(() => { pincel.fillStyle = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); pincel.fillRect(0, 0, 320, 180); }, 200);
    const video = player.querySelector('video');
    video.srcObject = tela.captureStream(10);
    video.play();
    player.querySelector('[data-tid="SubtitlesButton"]').addEventListener('click', () => {
      const menu = document.createElement('div');
      menu.className = 'menu';
      menu.innerHTML = '<div role="menuitem">Русские</div><div role="menuitem">English</div>';
      player.append(menu);
      menu.lastChild.addEventListener('click', () => {
        menu.remove();
        const legenda = document.createElement('div');
        legenda.dataset.tid = 'Subtitles';
        legenda.innerHTML = '<span></span>';
        player.append(legenda);
        let fala = 0;
        legenda.firstChild.textContent = FALAS[fala];
        setInterval(() => { if (!video.paused) legenda.firstChild.textContent = FALAS[++fala % FALAS.length]; }, 1500);
      });
    });
  });
</script>
</body></html>`;

function paginaDeEnsaio(endereco) {
  return new URL(endereco).pathname.startsWith('/film/') ? FILME : VITRINE;
}

module.exports = { paginaDeEnsaio, FALAS };
