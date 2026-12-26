import { Contagem } from './contagem.mjs';
import { atender } from './porta.mjs';

const OPERACOES = ['contar', 'totais'];

export class ContagemDoFunil {
  constructor(estado) {
    this.armazenamento = estado.storage;
    this.contagem = new Contagem(estado.storage);
  }

  async fetch(requisicao) {
    const { operacao, argumentos } = await requisicao.json();
    if (!OPERACOES.includes(operacao)) return new Response(null, { status: 404 });
    const resultado = await this.contagem[operacao](...argumentos);
    if (operacao === 'contar' && await this.armazenamento.getAlarm() === null) await this.alarm();
    return Response.json(resultado);
  }

  async alarm() {
    const proximo = await this.contagem.esquecerBilhetes();
    if (proximo !== null) await this.armazenamento.setAlarm(proximo);
  }
}

function contagemRemota(namespace) {
  const chamar = async (operacao, ...argumentos) => {
    const instancia = namespace.get(namespace.idFromName('unica'));
    const resposta = await instancia.fetch('https://contagem.interna/', { method: 'POST', body: JSON.stringify({ operacao, argumentos }) });
    if (!resposta.ok) throw new Error('contagem');
    return resposta.json();
  };
  return { contar: pedido => chamar('contar', pedido), totais: () => chamar('totais') };
}

export default {
  fetch: (requisicao, env) => atender(requisicao, { ligado: env.FUNIL_LIGADO, chaveDoPainel: env.CHAVE_DO_PAINEL, contagem: contagemRemota(env.CONTAGEM) }),
};
