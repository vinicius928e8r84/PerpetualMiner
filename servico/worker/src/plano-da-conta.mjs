import { PedidoInvalido } from './pedido.mjs';
import { limitesDe } from './planos.mjs';

const IDENTIFICADOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TENTATIVAS_POR_CARTAO = 3;

export const STATUS_DO_PLANO = { gratuito_sem_cartoes: 403 };

const inteiroDesde = minimo => valor => (/^\d{1,6}$/.test(String(valor)) && Number(valor) >= minimo ? Number(valor) : undefined);
const simOuNao = valor => new Map([['sim', true], ['nao', false]]).get(valor);

const CONFIGURACAO = {
  dias: { nome: 'TESTE_EM_DIAS', ler: inteiroDesde(1), serve: 'um número inteiro a partir de 1' },
  pedeCartaoDeCredito: { nome: 'TESTE_PEDE_CARTAO_DE_CREDITO', ler: simOuNao, serve: '"sim" ou "nao"' },
  cartoesDoGratuito: { nome: 'GRATUITO_EM_CARTOES_POR_DIA', ler: inteiroDesde(0), serve: 'um número inteiro a partir de 0' },
};

const codificar = texto => new TextEncoder().encode(texto);

async function resumoDaInstalacao(instalacao, segredo) {
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = await crypto.subtle.sign('HMAC', chave, codificar(`instalacao:${instalacao}`));
  return [...new Uint8Array(assinatura)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function lerUmValor(env, { nome, ler, serve }) {
  const valor = ler(env[nome]);
  if (valor === undefined) throw new Error(`o serviço não sobe: ${nome} falta ou não serve; use ${serve}`);
  return valor;
}

export const lerAConfiguracaoDoPlano = env => Object.fromEntries(Object.entries(CONFIGURACAO).map(([campo, regra]) => [campo, lerUmValor(env, regra)]));

export function limitesDaConta(plano, { planos, cartoesDoGratuito }) {
  if (plano !== 'gratuito') return { limites: limitesDe(plano, planos) };
  if (cartoesDoGratuito === 0) return { recusa: 'gratuito_sem_cartoes' };
  return { limites: { cartoes: cartoesDoGratuito, tentativas: cartoesDoGratuito * TENTATIVAS_POR_CARTAO, pago: false } };
}

export function planoDaConta({ guardados, segredo, configuracao: { dias, pedeCartaoDeCredito } }) {
  const planoDe = pessoa => guardados.lerPlano({ pessoa });

  async function comecarOTeste({ pessoa, instalacao, temCartaoDeCredito = false }) {
    if (typeof instalacao !== 'string' || !IDENTIFICADOR.test(instalacao)) throw new PedidoInvalido('instalacao');
    if (pedeCartaoDeCredito && temCartaoDeCredito !== true) return planoDe(pessoa);
    return guardados.comecarTeste({ pessoa, instalacao: await resumoDaInstalacao(instalacao, segredo), dias });
  }

  return { planoDe, comecarOTeste };
}
