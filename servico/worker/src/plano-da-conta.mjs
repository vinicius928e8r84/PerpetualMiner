import { PedidoInvalido } from './pedido.mjs';

const IDENTIFICADOR = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const PEDE_CARTAO_DE_CREDITO = new Map([['sim', true], ['nao', false]]);

const ehQuantidadeDeDias = dias => Number.isSafeInteger(dias) && dias > 0;

const codificar = texto => new TextEncoder().encode(texto);

async function resumoDaInstalacao(instalacao, segredo) {
  const chave = await crypto.subtle.importKey('raw', codificar(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = await crypto.subtle.sign('HMAC', chave, codificar(`instalacao:${instalacao}`));
  return [...new Uint8Array(assinatura)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export function lerAConfiguracaoDoTeste(env) {
  const dias = Number(env.TESTE_EM_DIAS);
  const pedeCartaoDeCredito = PEDE_CARTAO_DE_CREDITO.get(env.TESTE_PEDE_CARTAO_DE_CREDITO);
  return ehQuantidadeDeDias(dias) && pedeCartaoDeCredito !== undefined ? { dias, pedeCartaoDeCredito } : null;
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
