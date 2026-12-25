import { Contador } from './contador.mjs';
import { diaDe, fimDoDia } from './dia.mjs';

const OPERACOES = ['reservar', 'acertar'];

export class ContadorDoServico {
  constructor(state, env, agora = Date.now) {
    this.armazenamento = state.storage;
    this.agora = agora;
    this.contador = new Contador(state.storage.kv, agora);
  }

  async fetch(requisicao) {
    const { operacao, dados } = await requisicao.json();
    if (!OPERACOES.includes(operacao)) return new Response(null, { status: 404 });
    const resultado = this.contador[operacao](dados);
    if (await this.armazenamento.getAlarm() === null) await this.armazenamento.setAlarm(fimDoDia(diaDe(this.agora())));
    return Response.json(resultado);
  }

  async alarm() {
    const proximo = this.contador.limpar();
    if (proximo !== null) await this.armazenamento.setAlarm(proximo);
  }
}

export function contadorRemoto(namespace) {
  const chamar = async (operacao, dados) => {
    const instancia = namespace.get(namespace.idFromName('servico'));
    const resposta = await instancia.fetch('https://contador.interno/', { method: 'POST', body: JSON.stringify({ operacao, dados }) });
    if (!resposta.ok) throw new Error(`o contador respondeu ${resposta.status}`);
    return resposta.json();
  };
  return Object.fromEntries(OPERACOES.map(operacao => [operacao, dados => chamar(operacao, dados)]));
}
