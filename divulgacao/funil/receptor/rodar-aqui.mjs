import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { Contagem } from './contagem.mjs';
import { atender } from './porta.mjs';

const PORTA = 8799;

export class ArmazenamentoNaMemoria {
  constructor() {
    this.mapa = new Map();
    this.alarme = null;
  }

  async get(chave) { return this.mapa.get(chave); }

  async put(entradas) { for (const [chave, valor] of Object.entries(entradas)) this.mapa.set(chave, valor); }

  async delete(chaves) { for (const chave of chaves) this.mapa.delete(chave); }

  async list({ prefix }) { return new Map([...this.mapa].filter(([chave]) => chave.startsWith(prefix)).sort(([a], [b]) => (a < b ? -1 : 1))); }

  async getAlarm() { return this.alarme; }

  async setAlarm(quando) { this.alarme = quando; }
}

export function servir({ porta = PORTA, chaveDoPainel = 'so-neste-computador' } = {}) {
  const dependencias = { ligado: 'sim', chaveDoPainel, contagem: new Contagem(new ArmazenamentoNaMemoria()) };
  const servidor = createServer(async (pedido, saida) => {
    const partes = [];
    for await (const parte of pedido) partes.push(parte);
    const temCorpo = partes.length > 0;
    const requisicao = new Request(`http://127.0.0.1${pedido.url}`, { method: pedido.method, headers: pedido.headers, body: temCorpo ? Buffer.concat(partes) : undefined });
    const resposta = await atender(requisicao, dependencias);
    saida.writeHead(resposta.status, Object.fromEntries(resposta.headers));
    saida.end(await resposta.text());
  });
  return new Promise(pronto => { servidor.listen(porta, '127.0.0.1', () => pronto(servidor)); });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  await servir();
  process.stdout.write(`Receptor de teste em http://127.0.0.1:${PORTA}. Os números somem ao fechar. Ctrl+C para parar.\n`);
}
