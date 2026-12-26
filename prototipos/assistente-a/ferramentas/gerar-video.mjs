import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const [, , quadros, destino] = process.argv;
const QPS = 15, DURA = 44, L = 960, A = 540;

function pintor() {
  const c = document.createElement('canvas');
  c.width = 960; c.height = 540;
  const x = c.getContext('2d');
  const entre = (t, de, ate) => Math.max(0, Math.min(1, (t - de) / (ate - de)));
  const mistura = (a, b, k) => a + (b - a) * k;
  const cor = (a, b, k) => `rgb(${a.map((v, i) => Math.round(mistura(v, b[i], k))).join(',')})`;
  const estrelas = Array.from({ length: 90 }, (_, i) => [(i * 197.3) % 960, (i * 83.7) % 300, 0.6 + (i % 5) * 0.3]);
  const lampadaLigada = t => (t < 17 ? 1 : t < 19 ? (Math.sin(t * 37) > 0 ? 0.9 : 0.15) : 0);
  function brilho(px, py, raio, tinta, forca) {
    const g = x.createRadialGradient(px, py, 0, px, py, raio);
    g.addColorStop(0, `rgba(${tinta},${forca})`); g.addColorStop(1, `rgba(${tinta},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(px, py, raio, 0, 7); x.fill();
  }
  function facho(px, py, angulo, forca) {
    const g = x.createRadialGradient(px, py, 10, px, py, 760);
    g.addColorStop(0, `rgba(255,226,150,${0.75 * forca})`); g.addColorStop(1, 'rgba(255,226,150,0)');
    x.fillStyle = g; x.beginPath(); x.moveTo(px, py);
    x.arc(px, py, 760, angulo - 0.11, angulo + 0.11); x.fill();
  }
  function barco(px, py, vira, t) {
    x.save(); x.translate(px, py + Math.sin(t * 1.7) * 5); x.rotate(Math.sin(t * 1.3) * 0.06); x.scale(vira, 1);
    x.fillStyle = '#7b3f2b'; x.beginPath(); x.moveTo(-46, 0); x.lineTo(46, 0); x.lineTo(32, 22); x.lineTo(-34, 22); x.fill();
    x.fillStyle = '#4a2a20'; x.fillRect(-3, -74, 5, 74);
    x.fillStyle = '#efe6d3'; x.beginPath(); x.moveTo(-6, -70); x.lineTo(-6, -10); x.lineTo(-42, -10); x.fill();
    x.beginPath(); x.moveTo(6, -62); x.lineTo(6, -10); x.lineTo(32, -10); x.fill();
    x.restore();
  }
  window.pintar = t => {
    const dia = entre(t, 36, 43), nevoa = entre(t, 7, 12) * (1 - entre(t, 33, 40));
    const ceu = x.createLinearGradient(0, 0, 0, 340);
    ceu.addColorStop(0, cor([10, 16, 38], [92, 122, 170], dia)); ceu.addColorStop(1, cor([34, 48, 82], [250, 178, 120], dia));
    x.fillStyle = ceu; x.fillRect(0, 0, 960, 540);
    for (const [ex, ey, r] of estrelas) { x.fillStyle = `rgba(255,255,255,${(0.35 + 0.35 * Math.sin(t + ex)) * (1 - dia)})`; x.beginPath(); x.arc(ex, ey, r, 0, 7); x.fill(); }
    brilho(700, 96, 120, '220,228,255', 0.35 * (1 - dia));
    x.fillStyle = `rgba(236,238,250,${1 - dia})`; x.beginPath(); x.arc(700, 96, 30, 0, 7); x.fill();
    if (dia > 0) { brilho(760, 350 - dia * 60, 220, '255,214,140', 0.7 * dia); x.fillStyle = `rgba(255,232,180,${dia})`; x.beginPath(); x.arc(760, 350 - dia * 60, 36, 0, 7); x.fill(); }
    const mar = x.createLinearGradient(0, 330, 0, 540);
    mar.addColorStop(0, cor([24, 44, 74], [214, 142, 112], dia)); mar.addColorStop(1, cor([8, 16, 34], [44, 74, 110], dia));
    x.fillStyle = mar; x.fillRect(0, 335, 960, 205);
    for (let i = 0; i < 9; i++) {
      x.strokeStyle = `rgba(190,210,240,${0.08 + i * 0.012})`; x.lineWidth = 2; x.beginPath();
      for (let px = 0; px <= 960; px += 12) x.lineTo(px, 352 + i * 20 + Math.sin(px / (46 + i * 6) + t * (0.8 + i * 0.08) + i) * (2 + i * 0.6));
      x.stroke();
    }
    const vai = entre(t, 11, 31), volta = entre(t, 32, 38), vira = 1 - 2 * entre(t, 32, 33.6);
    if (t > 11) barco(mistura(mistura(1010, 520, vai), 850, volta), mistura(372, 404, vai) + volta * 20, Math.abs(vira) < 0.12 ? 0.12 : vira, t);
    x.fillStyle = cor([14, 18, 30], [58, 50, 58], dia);
    x.beginPath(); x.moveTo(0, 540); x.lineTo(0, 372); x.quadraticCurveTo(110, 318, 230, 352); x.lineTo(300, 392); x.lineTo(352, 408); x.lineTo(402, 446); x.lineTo(440, 540); x.fill();
    for (const [rx, ry, r] of [[430, 462, 24], [474, 482, 17], [388, 446, 22]]) { x.beginPath(); x.arc(rx, ry, r, Math.PI, 0); x.fill(); }
    const claro = cor([196, 200, 214], [250, 240, 226], dia);
    x.fillStyle = claro; x.beginPath(); x.moveTo(140, 350); x.lineTo(156, 140); x.lineTo(204, 140); x.lineTo(220, 350); x.fill();
    x.fillStyle = cor([150, 52, 48], [214, 84, 70], dia);
    x.beginPath(); x.moveTo(145, 290); x.lineTo(149, 236); x.lineTo(211, 236); x.lineTo(215, 290); x.fill();
    x.beginPath(); x.moveTo(153, 186); x.lineTo(156, 146); x.lineTo(204, 146); x.lineTo(207, 186); x.fill();
    x.fillStyle = '#20222e'; x.fillRect(146, 132, 68, 9); x.fillRect(160, 96, 40, 36);
    x.beginPath(); x.moveTo(152, 97); x.lineTo(180, 70); x.lineTo(208, 97); x.fill();
    const sobe = entre(t, 22, 26.6), janelas = [320, 262, 210, 164];
    janelas.forEach((jy, i) => { const perto = t >= 22 && t < 27 ? Math.max(0, 1 - Math.abs(sobe * 3.4 - i) * 1.3) : 0; x.fillStyle = perto ? `rgba(255,206,110,${0.25 + perto * 0.75})` : '#2b2f3f'; x.fillRect(173, jy, 14, 20); if (perto) brilho(180, jy + 10, 60, '255,200,100', perto * 0.6); });
    const luz = lampadaLigada(t);
    if (luz) { facho(180, 114, 0.42 + Math.sin(t * 0.55) * 0.3, luz * 0.8); brilho(180, 114, 70, '255,230,150', luz); }
    if (t >= 26.6 && t < 40) {
      const forca = 1 - entre(t, 38, 40), bx = 214 + Math.sin(t * 3.2) * 12, by = 106 + Math.abs(Math.cos(t * 3.2)) * 9;
      facho(bx, by, 0.72 + Math.sin(t * 1.4) * 0.1, forca * 0.95); brilho(bx, by, 90, '255,205,110', forca);
      x.fillStyle = `rgba(255,240,190,${forca})`; x.beginPath(); x.arc(bx, by, 7, 0, 7); x.fill();
    }
    if (t < 17 || t > 26.6) {
      const nx = t > 26.6 ? 200 : 262, ny = t > 26.6 ? 131 : 361;
      x.fillStyle = '#e0a63c'; x.beginPath(); x.moveTo(nx - 9, ny); x.lineTo(nx, ny - 27); x.lineTo(nx + 9, ny); x.fill();
      x.fillStyle = '#f0c9a4'; x.beginPath(); x.arc(nx, ny - 31, 6.5, 0, 7); x.fill();
      x.fillStyle = '#3a221a'; x.beginPath(); x.arc(nx, ny - 33, 6.8, Math.PI, 0); x.fill();
    }
    for (let i = 0; i < 13; i++) {
      const fx = ((i * 131 + t * (16 + i * 2)) % 1300) - 170, fy = 300 + (i % 5) * 34;
      x.save(); x.translate(fx, fy); x.scale(2.6, 0.55); brilho(0, 0, 100, '186,196,214', 0.36 * nevoa); x.restore();
    }
    if (t > 43) { x.fillStyle = `rgba(0,0,0,${t - 43})`; x.fillRect(0, 0, 960, 540); }
    return c.toDataURL('image/jpeg', 0.92);
  };
}

fs.mkdirSync(quadros, { recursive: true });
const navegador = await chromium.launch();
const pagina = await navegador.newPage();
await pagina.evaluate(pintor);
for (let i = 0; i < QPS * DURA; i++) {
  const dado = await pagina.evaluate(t => window.pintar(t), i / QPS);
  fs.writeFileSync(path.join(quadros, `${String(i).padStart(4, '0')}.jpg`), Buffer.from(dado.split(',')[1], 'base64'));
}
await navegador.close();
const entrada = ['-y', '-loglevel', 'error', '-threads', '2', '-framerate', String(QPS), '-i', path.join(quadros, '%04d.jpg'),
  '-f', 'lavfi', '-i', `anoisesrc=color=brown:amplitude=0.35:duration=${DURA}:seed=7,lowpass=f=520,tremolo=f=0.14:d=0.7,volume=0.5`, '-t', String(DURA), '-s', `${L}x${A}`];
execFileSync('ffmpeg', [...entrada, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '27', '-g', '30', '-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart', path.join(destino, 'video.mp4')]);
execFileSync('ffmpeg', [...entrada, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '38', '-b:v', '0', '-g', '30', '-cpu-used', '5', '-c:a', 'libopus', '-b:a', '40k', path.join(destino, 'video.webm')]);
