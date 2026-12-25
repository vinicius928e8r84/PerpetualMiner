import { BuscasDoDia } from './buscas-do-dia.mjs';
import { Contador } from './contador.mjs';
import { Credenciais } from './credenciais.mjs';
import { diaDe, fimDoDia } from './dia.mjs';

const DO_DINHEIRO = ['reservar', 'acertar'];
const DA_CREDENCIAL = ['guardarCredencial', 'lerCredencial', 'revogarCredencial', 'revogarCredenciais'];
const DA_BUSCA = ['contarABusca'];
const OPERACOES = [...DO_DINHEIRO, ...DA_CREDENCIAL, ...DA_BUSCA];

export class ContadorDoServico {
  constructor(state, env, agora = Date.now, registrar = console.warn) {
    this.armazenamento = state.storage;
    this.agora = agora;
    this.contador = new Contador(state.storage.kv, agora);
    const credenciais = new Credenciais(state.storage.kv);
    const buscas = new BuscasDoDia(state.storage.kv, agora, registrar);
    this.donos = new Map([[DO_DINHEIRO, this.contador], [DA_CREDENCIAL, credenciais], [DA_BUSCA, buscas]].flatMap(([operacoes, dono]) => operacoes.map(operacao => [operacao, dono])));
  }

  async fetch(requisicao) {
    const { operacao, dados } = await requisicao.json();
    if (!this.donos.has(operacao)) return new Response(null, { status: 404 });
    const resultado = this.donos.get(operacao)[operacao](dados);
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
