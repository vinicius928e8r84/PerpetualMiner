import { AssinaturasGuardadas } from './assinaturas-guardadas.mjs';
import { Contador } from './contador.mjs';
import { Credenciais } from './credenciais.mjs';
import { diaDe, fimDoDia } from './dia.mjs';
import { PlanosGuardados } from './planos-guardados.mjs';

const DO_DINHEIRO = ['reservar', 'acertar'];
const DA_CREDENCIAL = ['guardarCredencial', 'lerCredencial', 'revogarCredencial', 'revogarCredenciais'];
const DO_PLANO = ['comecarTeste', 'lerPlano'];
const DA_ASSINATURA = ['lerAssinante', 'guardarCliente', 'reservarPagina', 'comecarLeitura', 'guardarLeitura', 'lerPlanoPago'];
const OPERACOES = [...DO_DINHEIRO, ...DA_CREDENCIAL, ...DO_PLANO, ...DA_ASSINATURA];

export class ContadorDoServico {
  constructor(state, env, agora = Date.now) {
    this.armazenamento = state.storage;
    this.agora = agora;
    this.contador = new Contador(state.storage.kv, agora);
    this.credenciais = new Credenciais(state.storage.kv);
    this.planos = new PlanosGuardados(state.storage.kv, agora);
    this.assinaturas = new AssinaturasGuardadas(state.storage.kv, agora);
  }

  donoDa(operacao) {
    if (DA_CREDENCIAL.includes(operacao)) return this.credenciais;
    if (DA_ASSINATURA.includes(operacao)) return this.assinaturas;
    return DO_PLANO.includes(operacao) ? this.planos : this.contador;
  }

  async fetch(requisicao) {
    const { operacao, dados } = await requisicao.json();
    if (!OPERACOES.includes(operacao)) return new Response(null, { status: 404 });
    const resultado = this.donoDa(operacao)[operacao](dados);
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
