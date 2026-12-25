import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { atender } from '../src/atender.mjs';
import { ContadorDoServico, contadorRemoto } from '../src/contador-do-servico.mjs';
import { montarDependencias } from '../src/montar.mjs';

export const MEIO_DIA_EM_BRASILIA = Date.parse('2026-12-28T15:00:00Z');
export const MEIA_NOITE_SEGUINTE = '2026-12-29T03:00:00.000Z';
export const MINUTO = 60_000;
export const HORA = 60 * MINUTO;

const lerInstrucao = nome => readFileSync(new URL(`../instrucoes/${nome}.txt`, import.meta.url), 'utf8');
export const INSTRUCOES = { en_iniciante: lerInstrucao('en_iniciante'), ru_iniciante: lerInstrucao('ru_iniciante') };

export const USO = { input_tokens: 1000, input_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 }, output_tokens: 200 };
export const NANOS_DO_USO = (1000 * 100) + (200 * 500);

export const cartao = numero => `11111111-2222-4333-8444-${String(numero).padStart(12, '0')}`;

export const umPedido = (numero = 1, extras = {}) => ({
  cartao: cartao(numero),
  frase: 'She gave up the search after an hour.',
  termo: 'gave up',
  contexto: 'Livro - O farol - cap. 2',
  idioma: 'en',
  nivel: 'iniciante',
  explicacao: 'pt',
  ...extras,
});

class Armazenamento {
  constructor() {
    this.mapa = new Map();
    this.alarme = null;
    this.kv = {
      get: chave => structuredClone(this.mapa.get(chave)),
      put: (chave, valor) => { this.mapa.set(chave, structuredClone(valor)); },
      delete: chave => this.mapa.delete(chave),
      list: ({ prefix = '' } = {}) => [...this.mapa].filter(([chave]) => chave.startsWith(prefix)),
    };
  }

  async getAlarm() {
    return this.alarme;
  }

  async setAlarm(quando) {
    this.alarme = quando;
  }
}

export const responder = (corpo, status = 200) => async () => Response.json(corpo, { status });
export const textoPronto = (texto = 'Anki Card\nFront: She *gave up* the search.', usage = USO) => responder({
  status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: texto }] }],
  usage,
});
export const semResposta = (url, { signal }) => new Promise((_, rejeitar) => { signal.addEventListener('abort', () => rejeitar(signal.reason)); });

export function comEspera(resposta = textoPronto()) {
  let soltar;
  const solta = new Promise(resolver => { soltar = resolver; });
  return { soltar, responder: async (...argumentos) => { await solta; return resposta(...argumentos); } };
}

export const imagemPronta = (url = 'data:image/jpeg;base64,AAAA', nsfw = false) => responder({ images: [{ url }], has_nsfw_concepts: [nsfw] });

function umaOpenAI(respostas) {
  const chamadas = [];
  const buscar = (url, opcoes) => {
    chamadas.push({ url, cabecalhos: opcoes.headers, corpo: JSON.parse(opcoes.body) });
    const proxima = respostas.length > 1 ? respostas.shift() : respostas[0];
    return proxima(url, opcoes);
  };
  return { chamadas, buscar };
}

export const AMBIENTE = {
  OPENAI_CHAVE: 'chave-de-mentira',
  FAL_CHAVE: 'fal-de-mentira',
  SEGREDO_DA_PESSOA: 'segredo-so-dos-testes',
  PLANOS: JSON.stringify({
    teste: { cartoes: 5, tentativas: 15, pago: false },
    curto: { cartoes: 1, tentativas: 15, pago: false },
    vigiado: { cartoes: 5, tentativas: 2, pago: false },
    pago: { cartoes: 15, tentativas: 45, pago: true },
  }),
  TETO_DO_TESTE_EM_DOLARES: '1',
  TETO_DOS_PAGANTES_EM_DOLARES: '1',
  TETO_POR_REDE_EM_DOLARES: '1',
};

const credencialDeMentira = async requisicao => {
  const [, uid, plano = 'teste'] = /^Bearer (\w+)(?::(\w+))?$/.exec(requisicao.headers.get('authorization') ?? '') ?? [];
  return uid ? { uid, plano } : null;
};

export function umServico({ respostas = [textoPronto()], respostasDaFal = [imagemPronta()], env = {}, conferirCredencial = credencialDeMentira, conferirConta = null, planoDe = null, stripe = null, prazoEmMs = 20 } = {}) {
  let agora = MEIO_DIA_EM_BRASILIA;
  if (stripe) stripe.agora = () => agora;
  const armazenamento = new Armazenamento();
  const objeto = new ContadorDoServico({ storage: armazenamento }, {}, () => agora);
  const contador = contadorRemoto({ idFromName: nome => nome, get: () => ({ fetch: (url, opcoes) => objeto.fetch(new Request(url, opcoes)) }) });
  const openai = umaOpenAI([].concat(respostas));
  const fal = umaOpenAI([].concat(respostasDaFal));
  const daIA = url => (url.startsWith('https://fal.run/') ? fal : openai);
  const buscar = (url, opcoes) => (stripe && url.startsWith('https://api.stripe.com/') ? stripe : daIA(url)).buscar(url, opcoes);
  const dependencias = montarDependencias({ ...AMBIENTE, ...env }, { instrucoes: INSTRUCOES, conferirCredencial, conferirConta, planoDe, buscar, contador, prazoEmMs, agora: () => agora });

  async function pedir(corpo, { quem = 'ana', portador, metodo = 'POST', caminho = '/cartoes/texto', ip = '203.0.113.7', cabecalhos = {} } = {}) {
    const bruto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    const headers = { 'cf-connecting-ip': ip, ...(portador ?? quem ? { authorization: `Bearer ${portador ?? quem}` } : {}), ...cabecalhos };
    const saida = await atender(new Request(`https://servico.invalid${caminho}`, { method: metodo, body: metodo === 'POST' ? bruto : undefined, headers }), dependencias);
    const texto = await saida.text();
    return { status: saida.status, corpo: texto ? JSON.parse(texto) : null, cabecalhos: saida.headers };
  }

  const guardados = prefixo => armazenamento.kv.list({ prefix: prefixo }).map(([, valor]) => valor);
  return {
    pedir,
    openai,
    fal,
    contador,
    armazenamento,
    objeto,
    passar: ms => { agora += ms; },
    irPara: quando => { agora = quando; },
    gastoPorDia: () => guardados('gasto:').map(gasto => gasto.nanos),
    pessoas: () => guardados('pessoa:').map(({ cartoes, tentativas }) => ({ cartoes, tentativas })),
  };
}

export async function ateChamar(servico, vezes) {
  const limite = Date.now() + 10_000;
  while (servico.openai.chamadas.length < vezes && Date.now() < limite) await new Promise(resolver => { setTimeout(resolver, 1); });
  assert.equal(servico.openai.chamadas.length, vezes, 'chamadas à OpenAI');
}
