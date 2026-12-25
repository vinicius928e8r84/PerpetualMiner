import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PROTOTIPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), REPO = path.resolve(PROTOTIPO, '../..');
const DA_EXTENSAO = ['manifest.json', 'background.js', 'content.js', 'bookreader', 'lib', 'overlay', 'painel', 'popup', 'relato', 'veio'];
const DO_ASSISTENTE = ['falas.js', 'respostas.js', 'assistente-estilo.js', 'assistente.js', 'ligar-na-extensao.js'];

export function montar(destino) {
  for (const nome of DA_EXTENSAO) fs.cpSync(path.join(REPO, nome), path.join(destino, nome), { recursive: true });
  for (const nome of DO_ASSISTENTE) fs.cpSync(path.join(PROTOTIPO, nome), path.join(destino, 'assistente-a', nome));
  const arquivo = path.join(destino, 'manifest.json'), manifesto = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  manifesto.content_scripts[0].js.push(...DO_ASSISTENTE.map(nome => `assistente-a/${nome}`));
  fs.writeFileSync(arquivo, JSON.stringify(manifesto, null, 2));
  return destino;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(`${montar(path.resolve(process.argv[2]))}\n`);
