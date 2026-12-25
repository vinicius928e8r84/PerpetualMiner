import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { custoMaximo } from '../../src/custo.mjs';
import { montarAPergunta } from '../../src/pergunta.mjs';
import { INSTRUCOES, NANOS_DO_USO, umPedido, USO } from '../falsos.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.join(AQUI, '..', '..');
const estado = mkdtempSync(path.join(tmpdir(), 'pm-servico-'));
const RESERVA = custoMaximo(montarAPergunta(umPedido(), INSTRUCOES));

const openai = { chamadas: 0, muda: false };
const servidor = createServer((requisicao, resposta) => {
  requisicao.resume();
  openai.chamadas += 1;
  if (openai.muda) return;
  setTimeout(() => {
    resposta.setHeader('Content-Type', 'application/json');
    resposta.end(JSON.stringify({ status: 'completed', output: [{ content: [{ type: 'output_text', text: 'Anki Card' }] }], usage: USO }));
  }, 300);
});
await new Promise(resolver => { servidor.listen(0, '127.0.0.1', resolver); });
const endereco = `http://127.0.0.1:${servidor.address().port}`;

async function portaLivre() {
  const reserva = createServer();
  await new Promise(resolver => { reserva.listen(0, '127.0.0.1', resolver); });
  const { port } = reserva.address();
  await new Promise(resolver => { reserva.close(resolver); });
  return port;
}

const PORTA = await portaLivre();

let wrangler = null;

async function pedir(numero, quem) {
  const resposta = await fetch(`http://127.0.0.1:${PORTA}/cartoes/texto`, { method: 'POST', headers: { authorization: `Bearer ${quem}` }, body: JSON.stringify(umPedido(numero)) });
  return { status: resposta.status, ...await resposta.json() };
}

const noAr = () => fetch(`http://127.0.0.1:${PORTA}/`).then(() => true, () => false);

async function ligar(configuracao, tetoEmNanos) {
  const opcoes = ['dev', '--config', configuracao, '--ip', '127.0.0.1', '--port', String(PORTA), '--persist-to', estado, '--var', `OPENAI_DE_MENTIRA:${endereco}`, `TETO_DO_TESTE_EM_DOLARES:${tetoEmNanos / 1e9}`, 'OPENAI_CHAVE:chave-de-mentira', 'SEGREDO_DA_PESSOA:segredo-so-da-rodada-local'];
  wrangler = spawn(path.join(RAIZ, 'node_modules', '.bin', 'wrangler'), opcoes, { cwd: RAIZ, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  let saida = '';
  for (const canal of [wrangler.stdout, wrangler.stderr]) canal.on('data', pedaco => { saida += pedaco; });
  for (let vez = 0; vez < 240; vez += 1) {
    if (await noAr()) return;
    await esperar(500);
  }
  throw new Error(`o wrangler dev não subiu:\n${saida}`);
}

async function matar() {
  process.kill(-wrangler.pid, 'SIGKILL');
  for (let vez = 0; vez < 100 && await noAr(); vez += 1) await esperar(100);
  assert.equal(await noAr(), false, 'o Worker morto ainda responde');
}

const passou = texto => process.stdout.write(`ok  ${texto}\n`);

try {
  await ligar(path.join(RAIZ, 'wrangler.toml'), 1e9);
  assert.deepEqual(await pedir(1, 'ana:teste'), { status: 503, erro: 'desligado' });
  assert.equal(openai.chamadas, 0);
  passou('o Worker de verdade, mesmo com uma chave, diz que está desligado e não chama ninguém');
  await matar();

  await ligar(path.join(AQUI, 'wrangler.toml'), 1e9);
  assert.deepEqual(await pedir(1, 'ana:teste'), { status: 200, texto: 'Anki Card', restam: 4 });
  passou('um Cartão volta com o texto e restam 4');

  const iguais = await Promise.all(Array.from({ length: 5 }, () => pedir(2, 'ana:teste')));
  assert.deepEqual(iguais.map(saida => saida.status).sort(), [200, 409, 409, 409, 409]);
  assert.equal(openai.chamadas, 2);
  passou('5 pedidos ao mesmo tempo com o mesmo cartao: 1 chamada');

  const ultimos = await Promise.all([3, 4, 5, 6, 7].map(numero => pedir(numero, 'bia:curto')));
  assert.deepEqual(ultimos.map(saida => saida.status).sort(), [200, 429, 429, 429, 429]);
  assert.equal(openai.chamadas, 3);
  passou('5 pedidos ao mesmo tempo no último Cartão do dia: 1 passa');

  openai.muda = true;
  assert.deepEqual(await pedir(8, 'caio:curto'), { status: 503, erro: 'fornecedor_fora' });
  passou('tempo esgotado: fornecedor fora');

  const cortado = pedir(9, 'davi:curto').catch(() => 'cortado');
  while (openai.chamadas < 5) await esperar(20);
  const morreuEm = Date.now();
  await matar();
  assert.equal(await cortado, 'cortado');
  openai.muda = false;

  const gasto = (3 * NANOS_DO_USO) + (2 * RESERVA);
  await ligar(path.join(AQUI, 'wrangler.toml'), gasto + RESERVA - 1);
  assert.equal((await pedir(10, 'eva:teste')).erro, 'servico_cheio');
  assert.equal((await pedir(9, 'davi:curto')).erro, 'cartao_em_andamento');
  await matar();
  await ligar(path.join(AQUI, 'wrangler.toml'), gasto + RESERVA);
  assert.equal((await pedir(10, 'eva:teste')).status, 200);
  passou('Worker morto com SIGKILL no meio: a reserva ficou gravada e conta como gasta, até o último nanodólar do teto');
  await matar();

  await ligar(path.join(AQUI, 'wrangler.toml'), 1e9);
  await esperar(Math.max(morreuEm + 61_000 - Date.now(), 0));
  assert.deepEqual(await pedir(9, 'davi:curto'), { status: 200, texto: 'Anki Card', restam: 0 });
  passou('1 minuto depois, o mesmo cartao passa sem contar outro Cartão');
  assert.equal((await pedir(11, 'caio:curto')).status, 200);
  passou('o Cartão do tempo esgotado tinha voltado para a pessoa');
} finally {
  if (wrangler) await matar().catch(() => {});
  servidor.closeAllConnections();
  servidor.close();
  rmSync(estado, { recursive: true, force: true });
}
