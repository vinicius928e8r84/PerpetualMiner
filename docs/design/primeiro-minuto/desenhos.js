// PROTÓTIPO DESCARTÁVEL (#1051). Os desenhos que fazem de foto e de vídeo: nenhuma imagem é de verdade.
(function (raiz) {
  'use strict';

  function fotoDoFarol() {
    return `<svg viewBox="0 0 364 168" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Foto de teste: um farol na praia">
      <defs><linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3557"/><stop offset="1" stop-color="#f4a261"/></linearGradient></defs>
      <rect width="364" height="168" fill="url(#ceu)"/>
      <circle cx="70" cy="112" r="22" fill="#ffd27a"/>
      <rect y="118" width="364" height="50" fill="#1b4965"/>
      <path d="M150 168 Q230 120 364 132 V168Z" fill="#e9c98c"/>
      <polygon points="232,34 300,10 300,58" fill="#fff3c4" opacity=".55"/>
      <polygon points="212,140 252,140 244,46 220,46" fill="#f8f4ec"/>
      <polygon points="214.500,112 249.500,112 247.500,90 216.500,90" fill="#c8402f"/>
      <polygon points="218.500,68 245.500,68 244,46 220,46" fill="#c8402f"/>
      <rect x="222" y="28" width="20" height="18" fill="#ffd27a"/>
      <polygon points="218,28 246,28 232,14" fill="#33302a"/>
    </svg>`;
  }

  function cenaDoVideo() {
    return `<svg class="cena" viewBox="0 0 960 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><linearGradient id="ceu-video" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16324f"/><stop offset="1" stop-color="#e8956a"/></linearGradient></defs>
      <rect width="960" height="540" fill="url(#ceu-video)"/>
      <circle cx="210" cy="330" r="54" fill="#ffd27a"/>
      <rect y="350" width="960" height="190" fill="#1b4965"/>
      <path d="M340 540 Q600 380 960 420 V540Z" fill="#d9b779"/>
      <polygon points="700,118 900,50 900,186" fill="#fff3c4" opacity=".45"/>
      <polygon points="650,430 750,430 730,150 670,150" fill="#f8f4ec"/>
      <polygon points="657,340 743,340 738,270 662,270" fill="#c8402f"/>
      <polygon points="666,212 734,212 730,150 670,150" fill="#c8402f"/>
      <rect x="676" y="104" width="48" height="46" fill="#ffd27a"/>
      <polygon points="666,104 734,104 700,70" fill="#33302a"/>
    </svg>`;
  }

  raiz.PrimeiroMinuto.Desenhos = { fotoDoFarol, cenaDoVideo };
})(globalThis);
