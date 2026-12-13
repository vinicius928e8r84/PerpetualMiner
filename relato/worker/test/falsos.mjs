import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { atender } from '../src/atender.mjs';
import { Estado, EstadoDoRelato, estadoRemoto } from '../src/estado.mjs';
import { montarDependencias } from '../src/montar.mjs';

export const REPO_PUBLICO = 'dono/PerpetualMiner';
export const REPO_PRIVADO = 'dono/PerpetualMiner-relatos';
export const AGORA = Date.parse('2026-12-02T15:00:00Z');

const lerContrato = arquivo => JSON.parse(readFileSync(new URL(`../../contrato/${arquivo}`, import.meta.url), 'utf8'));
export const contrato = lerContrato('exemplos.json');
export const contratoDoPrivado = lerContrato('exemplos-do-privado.json');
export const contratoDoFiltro = lerContrato('exemplos-do-filtro.json');

export const umaChave = formato => generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: formato, format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});

class Memoria {
  constructor() {
    this.mapa = new Map();
    this.alarme = null;
  }

  async setAlarm(quando) {
    this.alarme = quando;
  }

  async get(chave) {
    return this.mapa.get(chave);
  }

  async put(chave, valor) {
    this.mapa.set(chave, valor);
  }

  async delete(chaves) {
    for (const chave of [].concat(chaves)) this.mapa.delete(chave);
  }

  async list() {
    return new Map(this.mapa);
  }
}

const resposta = (status, corpo) => ({ ok: status < 400, status, json: async () => corpo });

export function umGitHubFalso({ chave = umaChave('pkcs8').privateKey, falhaEm = () => false } = {}) {
  const chamadas = [];
  const contagem = {};
  const proximo = repo => {
    contagem[repo] = (contagem[repo] ?? 0) + 1;
    return contagem[repo];
  };

  async function buscar(url, { method, headers, body }) {
    const caminho = new URL(url).pathname;
    const corpo = body === undefined ? undefined : JSON.parse(body);
    chamadas.push({ metodo: method, caminho, cabecalhos: headers, corpo });
    const falha = falhaEm({ metodo: method, caminho });
    if (falha) return resposta(typeof falha === 'number' ? falha : 500, {});
    if (caminho.endsWith('/access_tokens')) return resposta(201, { token: 'token-da-instalacao', expires_at: new Date(AGORA + 3600 * 1000).toISOString() });
    const issue = /^\/repos\/([^/]+\/[^/]+)\/issues$/.exec(caminho);
    if (method === 'POST' && issue) {
      const numero = proximo(issue[1]);
      return resposta(201, { number: numero, html_url: `https://github.com/${issue[1]}/issues/${numero}` });
    }
    return method === 'PUT' ? resposta(201, {}) : resposta(200, {});
  }

  const dosRepos = repo => chamadas.filter(chamada => chamada.caminho.startsWith(`/repos/${repo}/`));
  return { buscar, chamadas, chave, dosRepos };
}

export function umAmbiente(github, extras = {}) {
  const env = {
    GITHUB_APP_ID: '123456',
    GITHUB_APP_CHAVE_PRIVADA: github.chave,
    GITHUB_APP_INSTALACAO_ID: '987',
    REPO_PUBLICO,
    REPO_PRIVADO,
    MODELO_DE_TITULO: '@cf/modelo/qualquer',
    SEGREDO_DO_IP: 'segredo-so-dos-testes',
    ...extras,
  };
  return env;
}

function umDurableObject(memoria) {
  const durableObject = new EstadoDoRelato({ storage: memoria });
  const namespace = { idFromName: nome => nome, get: () => ({ fetch: (url, opcoes) => durableObject.fetch(new Request(url, opcoes)) }) };
  return { durableObject, estado: estadoRemoto(namespace) };
}

export function umWorker({ github = umGitHubFalso(), env = {}, agora: inicio = AGORA, noDurableObject = false } = {}) {
  let agora = inicio;
  const memoria = new Memoria();
  let sorteios = 0;
  const { durableObject, estado } = noDurableObject ? umDurableObject(memoria) : { estado: new Estado(memoria, () => Math.floor(agora / 1000)) };
  const dependencias = montarDependencias(umAmbiente(github, env), {
    buscar: github.buscar,
    estado,
    agora: () => agora,
    sortear: () => `sorteio-${(sorteios += 1)}`,
    cache: {},
    prazoDaIAEmMs: 50,
  });

  async function enviar(corpo, { metodo = 'POST', caminho = '/relatos', ip = '203.0.113.7' } = {}) {
    const bruto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    const requisicao = new Request(`https://relato.perpetualminer.com${caminho}`, { method: metodo, body: metodo === 'GET' ? undefined : bruto, headers: { 'cf-connecting-ip': ip } });
    const saida = await atender(requisicao, dependencias);
    const texto = await saida.text();
    return { status: saida.status, corpo: texto ? JSON.parse(texto) : null, cabecalhos: saida.headers };
  }

  const passar = segundos => { agora += segundos * 1000; };
  return { enviar, github, memoria, passar, durableObject };
}

export const copiaDoPedido = () => structuredClone(contrato.pedido.corpo);
export const copiaDoPedidoCompleto = () => structuredClone(contratoDoPrivado.pedidoCompleto.corpo);

export const comOutraInstalacao = (pedido, numero) => ({ ...pedido, instalacao: `22222222-2222-4333-8444-${String(numero).padStart(12, '0')}` });

// Um relato com uma descricao so dele: nao se junta a nenhum outro, entao abre issue nova e gasta o limite.
export const comOutroProblema = (pedido, numero) => ({ ...pedido, descricao: `O problema numero ${numero} e diferente de todos os outros.` });

export const todoOTexto = chamadas => JSON.stringify(chamadas.map(chamada => chamada.corpo));
