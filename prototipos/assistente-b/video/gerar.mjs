import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '../../..');
const { chromium } = createRequire(path.join(raiz, 'e2e/package.json'))('@playwright/test');
const { FALAS, DURACAO } = createRequire(import.meta.url)('../gravadas.js');
const rascunho = process.argv[2];
if (!rascunho) throw new Error('uso: node gerar.mjs <pasta de rascunho>');
const QUADROS = 15;
mkdirSync(path.join(rascunho, 'quadros'), { recursive: true });

function desenhar(t) {
  const c = document.querySelector('canvas');
  const x = c.getContext('2d');
  const passo = (de, ate) => { const p = Math.max(0, Math.min(1, (t - de) / (ate - de))); return p * p * (3 - 2 * p); };
  const luz = passo(12.3, 15.5);
  const ceu = x.createLinearGradient(0, 0, 0, 330);
  ceu.addColorStop(0, '#0b1730'); ceu.addColorStop(1, '#2f4a68');
  x.fillStyle = ceu; x.fillRect(0, 0, 960, 540);
  for (let i = 0; i < 70; i++) {
    x.globalAlpha = .35 + .3 * Math.sin(t * 1.3 + i * 2.1);
    x.fillStyle = '#fff'; x.fillRect(Math.abs(Math.sin(i * 12.9898) * 43758.5) % 960, Math.abs(Math.sin(i * 78.233) * 12543.1) % 260, 2, 2);
  }
  x.globalAlpha = 1;
  x.fillStyle = '#f3ead0'; x.beginPath(); x.arc(170, 95, 34, 0, 7); x.fill();
  x.fillStyle = '#101f3b'; x.beginPath(); x.arc(184, 86, 30, 0, 7); x.fill();
  if (luz > 0) {
    const giro = Math.sin(t * .8) * 45;
    const feixe = x.createLinearGradient(716, 150, 120, 330);
    feixe.addColorStop(0, `rgba(255,214,120,${.75 * luz})`); feixe.addColorStop(1, 'rgba(255,214,120,0)');
    x.fillStyle = feixe; x.beginPath(); x.moveTo(716, 142); x.lineTo(60, 240 + giro); x.lineTo(60, 400 + giro); x.lineTo(716, 160); x.fill();
  }
  x.fillStyle = '#152236'; x.beginPath(); x.moveTo(590, 345); x.quadraticCurveTo(650, 280, 730, 285); x.quadraticCurveTo(830, 280, 960, 345); x.fill();
  x.fillStyle = '#d9d4c7'; x.beginPath(); x.moveTo(690, 290); x.lineTo(698, 170); x.lineTo(734, 170); x.lineTo(744, 290); x.fill();
  x.fillStyle = '#a8443a'; x.fillRect(696, 205, 41, 20); x.fillRect(692, 250, 49, 20);
  x.fillStyle = luz > 0 ? `rgb(${60 + 195 * luz},${70 + 150 * luz},${90 + 40 * luz})` : '#2b3546'; x.fillRect(701, 140, 30, 30);
  x.fillStyle = '#7a2f28'; x.beginPath(); x.moveTo(694, 140); x.lineTo(716, 116); x.lineTo(738, 140); x.fill();
  if (t > 16) {
    const mao = Math.sin(t * 7) * 9;
    x.strokeStyle = '#1a1a22'; x.fillStyle = '#1a1a22'; x.lineWidth = 4; x.lineCap = 'round';
    x.beginPath(); x.arc(716, 150, 5, 0, 7); x.fill(); x.fillRect(711, 155, 10, 15);
    x.beginPath(); x.moveTo(713, 158); x.lineTo(700 + mao, 140); x.stroke();
  }
  x.fillStyle = '#16304a'; x.fillRect(0, 340, 960, 200);
  for (let i = 0; i < 9; i++) {
    x.strokeStyle = `rgba(150,190,215,${.1 + i * .025})`; x.lineWidth = 2; x.beginPath();
    for (let a = 0; a <= 960; a += 12) x.lineTo(a, 352 + i * 21 + Math.sin(a / 46 + t * 1.5 + i * 1.7) * 4);
    x.stroke();
  }
  if (luz > 0) { x.fillStyle = `rgba(255,210,120,${.2 * luz})`; x.beginPath(); x.ellipse(430, 392, 250 * luz, 20, 0, 0, 7); x.fill(); }
  const parada = passo(8, 9) - passo(15.8, 17);
  const bx = 130 + 190 * passo(3, 9) + 250 * passo(16, 25.5);
  const by = 400 + Math.sin(t * 1.6) * 5;
  const remo = Math.sin(t * 3.2) * (1 - parada);
  x.strokeStyle = '#c39b62'; x.lineWidth = 5; x.beginPath(); x.moveTo(bx + 5, by - 14); x.lineTo(bx - 42 - remo * 22, by + 30); x.stroke();
  x.fillStyle = '#6b3d22'; x.beginPath(); x.moveTo(bx - 75, by - 10); x.lineTo(bx + 85, by - 10); x.quadraticCurveTo(bx + 60, by + 26, bx + 38, by + 26); x.lineTo(bx - 48, by + 26); x.quadraticCurveTo(bx - 68, by + 20, bx - 75, by - 10); x.fill();
  const inclina = remo * 5;
  x.fillStyle = '#d9a441'; x.beginPath(); x.moveTo(bx - 20, by - 8); x.lineTo(bx - 13 + inclina, by - 50); x.lineTo(bx + 11 + inclina, by - 50); x.lineTo(bx + 20, by - 8); x.fill();
  x.fillStyle = '#e8bd98'; x.beginPath(); x.arc(bx + inclina, by - 62 + parada * 4, 13, 0, 7); x.fill();
  x.fillStyle = '#4a2a1c'; x.beginPath(); x.arc(bx - 3 + inclina, by - 66 + parada * 4, 13, 2.6, 6.2); x.fill();
  const fim = passo(25.6, 27);
  x.fillStyle = `rgba(0,0,0,${Math.max(1 - passo(0, .8) - .15, fim * .85, 0)})`; x.fillRect(0, 0, 960, 540);
  return c.toDataURL('image/jpeg', .92);
}

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
await pagina.setContent('<canvas width="960" height="540"></canvas>');
for (let i = 0; i < DURACAO * QUADROS; i++) {
  const dados = await pagina.evaluate(desenhar, i / QUADROS);
  writeFileSync(path.join(rascunho, 'quadros', `${String(i).padStart(4, '0')}.jpg`), Buffer.from(dados.split(',')[1], 'base64'));
}
await navegador.close();

const vozes = FALAS.map((f, i) => {
  const texto = path.join(rascunho, `fala-${i}.txt`);
  writeFileSync(texto, f.fala);
  return ['-f', 'lavfi', '-i', `flite=textfile=${texto}:voice=slt`];
}).flat();
const atrasos = FALAS.map((f, i) => `[${i + 1}:a]aresample=48000,adelay=${Math.round(f.de * 1000 + 150)}:all=1[a${i}]`).join(';');
const mar = `anoisesrc=color=brown:amplitude=.12:duration=${DURACAO}:sample_rate=48000,lowpass=f=500,tremolo=f=.15:d=.6`;
const filtro = `${atrasos};${mar}[mar];${FALAS.map((_, i) => `[a${i}]`).join('')}[mar]amix=inputs=${FALAS.length + 1}:normalize=0,atrim=0:${DURACAO}[som]`;
const comum = ['-y', '-v', 'error', '-framerate', String(QUADROS), '-i', path.join(rascunho, 'quadros/%04d.jpg'), ...vozes, '-filter_complex', filtro, '-map', '0:v', '-map', '[som]', '-t', String(DURACAO)];
execFileSync('ffmpeg', [...comum, '-c:v', 'libvpx-vp9', '-crf', '36', '-b:v', '0', '-threads', '2', '-g', '30', '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '48k', path.join(aqui, 'farol.webm')]);
execFileSync('ffmpeg', [...comum, '-c:v', 'libx264', '-crf', '27', '-threads', '2', '-g', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', path.join(aqui, 'farol.mp4')]);
