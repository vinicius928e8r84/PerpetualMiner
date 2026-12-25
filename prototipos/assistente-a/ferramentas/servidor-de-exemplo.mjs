import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import '../falas.js';
import '../respostas.js';

const PASTA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webm': 'video/webm', '.mp4': 'video/mp4' };
const ROTAS = new Set(['/assistente', '/contexto', '/palavras']);

async function responder(req, res, rota) {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(globalThis.Respostas.responder(rota, JSON.parse(Buffer.concat(partes)))));
}
function arquivo(req, res, rota) {
  const alvo = path.join(PASTA, path.normalize(rota === '/' ? '/index.html' : rota)), tipo = TIPOS[path.extname(alvo)];
  if (!tipo || !fs.existsSync(alvo)) { res.writeHead(404).end(); return; }
  const total = fs.statSync(alvo).size, faixa = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  const de = faixa ? Number(faixa[1]) : 0, ate = faixa?.[2] ? Math.min(Number(faixa[2]), total - 1) : total - 1;
  res.writeHead(faixa ? 206 : 200, { 'Content-Type': tipo, 'Accept-Ranges': 'bytes', 'Content-Length': ate - de + 1, ...(faixa && { 'Content-Range': `bytes ${de}-${ate}/${total}` }) });
  fs.createReadStream(alvo, { start: de, end: ate }).pipe(res);
}
export const servir = porta => new Promise(pronto => {
  const servidor = http.createServer((req, res) => {
    const rota = new URL(req.url, 'http://x').pathname;
    if (req.method === 'POST' && ROTAS.has(rota)) responder(req, res, rota).catch(() => res.destroy());
    else arquivo(req, res, rota);
  });
  servidor.listen(porta, '127.0.0.1', () => pronto(servidor));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const servidor = await servir(Number(process.argv[2]) || 0);
  process.stdout.write(`http://127.0.0.1:${servidor.address().port}/\n`);
}
