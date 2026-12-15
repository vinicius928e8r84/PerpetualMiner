'use strict';

const CENA_JANELAS = [[86, 160], [98, 176], [122, 132], [134, 150], [186, 112], [198, 150], [210, 128], [258, 176],
  [300, 142], [312, 160], [372, 122], [384, 160], [436, 92], [448, 130], [460, 110], [474, 150], [512, 176], [540, 148]];

const CENA_SVG = [
  '<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g class="cena__camera">',
  '<rect width="640" height="360" fill="#17121c"/>',
  '<rect x="70" y="36" width="500" height="170" fill="#15204a"/>',
  '<rect x="70" y="140" width="500" height="66" fill="#2a2452"/>',
  '<circle cx="520" cy="70" r="15" fill="#f4ead2"/>',
  '<path fill="#0a0f24" d="M70 206v-56h40v-30h36v50h30v-70h44v70h28v-40h40v40h36v-60h30v60h40v-90h46v90h30v-40h40v76z"/>',
  CENA_JANELAS.map(([x, y]) => `<rect x="${x}" y="${y}" width="5" height="7" fill="#ffd27a"/>`).join(''),
  '<path fill="none" stroke="#2b2230" stroke-width="8" d="M70 36h500v170H70zM236 36v170M404 36v170"/>',
  '<text x="92" y="82" font-family="Arial" font-size="26" font-weight="700" fill="#ff6b8b" stroke="#ff6b8b" stroke-opacity=".3" stroke-width="5">OPEN</text>',
  '<path d="M320 0v52" stroke="#3a3040" stroke-width="3"/><path d="M290 78l30-28 30 28z" fill="#c9862b"/>',
  '<path d="M290 78h60l120 282H170z" fill="#ffd58a" opacity=".1"/><path d="M304 78h32l64 282H240z" fill="#ffd58a" opacity=".1"/>',
  '<path d="M126 360c0-72 32-104 80-104s80 32 80 104z" fill="#b5485a"/><rect x="194" y="224" width="24" height="40" fill="#d99873"/>',
  '<ellipse cx="206" cy="194" rx="34" ry="40" fill="#e8b08a"/><circle cx="178" cy="148" r="17" fill="#2c1a14"/>',
  '<path d="M170 198c-5-42 12-66 38-66s44 22 37 62c-10-24-30-34-52-31-11 6-17 19-23 35z" fill="#2c1a14"/>',
  '<path d="M196 262h20l-10 16z" fill="#f2eee6"/>',
  '<path d="M200 200v6M224 200v6M208 220q7 4 13 0" fill="none" stroke="#2c1a14" stroke-width="4" stroke-linecap="round"/>',
  '<path d="M360 360c0-76 34-108 82-108s82 32 82 108z" fill="#2f4a5e"/><rect x="430" y="222" width="24" height="40" fill="#b57d5c"/>',
  '<ellipse cx="442" cy="190" rx="35" ry="42" fill="#c98f6b"/>',
  '<path d="M405 186c-3-36 14-58 39-58s41 20 36 54c-18-18-44-20-75 4z" fill="#191516"/>',
  '<path d="M422 196v6M446 196v6M426 216q6 3 12 0" fill="none" stroke="#191516" stroke-width="4" stroke-linecap="round"/>',
  '<rect y="270" width="640" height="90" fill="#4a2c1c"/><rect y="270" width="640" height="7" fill="#8a5630"/>',
  '<rect x="304" y="246" width="34" height="26" rx="4" fill="#f2eee6"/>',
  '<path d="M338 252c12 0 12 14 0 14M312 238c-6-8 6-10 0-18M328 238c-6-8 6-10 0-18" stroke="#f2eee6" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"/>',
  '</g></svg>',
].join('');

function cenaMontar(plano) {
  const no = el('div', 'cena');
  no.innerHTML = CENA_SVG;
  no.dataset.plano = plano;
  return no;
}
