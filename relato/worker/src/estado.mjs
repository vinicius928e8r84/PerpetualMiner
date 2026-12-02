const DIA_EM_SEGUNDOS = 86400;
const DE_UMA_VEZ = 128;
const OPERACOES = ['consumir', 'buscarImpressao', 'guardarImpressao'];

const chaveDoContador = (regra, janela) => `c:${regra.chave}:${janela}`;

function lerContador(regra, agora) {
  const janela = Math.floor(agora / regra.janela);
  const fim = (janela + 1) * regra.janela;
  return { chave: chaveDoContador(regra, janela), regra, fim, restante: fim - agora };
}

export class Estado {
  constructor(armazenamento, segundosAgora) {
    this.armazenamento = armazenamento;
    this.segundosAgora = segundosAgora;
  }

  async limpar(agora) {
    const todas = await this.armazenamento.list();
    const vencidas = [...todas].filter(([, valor]) => valor.ate <= agora).map(([chave]) => chave);
    for (let inicio = 0; inicio < vencidas.length; inicio += DE_UMA_VEZ) await this.armazenamento.delete(vencidas.slice(inicio, inicio + DE_UMA_VEZ));
  }

  async contadoresDe(regras, agora) {
    const lidos = regras.map(regra => lerContador(regra, agora));
    const gravados = await Promise.all(lidos.map(lido => this.armazenamento.get(lido.chave)));
    return lidos.map((lido, posicao) => ({ ...lido, usados: gravados[posicao]?.n ?? 0 }));
  }

  async consumir(regras) {
    const agora = this.segundosAgora();
    await this.limpar(agora);
    const contadores = await this.contadoresDe(regras, agora);
    const estourados = contadores.filter(contador => contador.usados >= contador.regra.limite);
    if (estourados.length > 0) return { permitido: false, tentarDepoisDe: Math.max(...estourados.map(contador => contador.restante)) };
    await Promise.all(contadores.map(contador => this.armazenamento.put(contador.chave, { n: contador.usados + 1, ate: contador.fim })));
    return { permitido: true, tentarDepoisDe: 0 };
  }

  async buscarImpressao(impressao) {
    const guardada = await this.armazenamento.get(`i:${impressao}`);
    return guardada && guardada.ate > this.segundosAgora() ? guardada.valor : null;
  }

  async guardarImpressao(impressao, valor, segundos = DIA_EM_SEGUNDOS) {
    await this.armazenamento.put(`i:${impressao}`, { valor, ate: this.segundosAgora() + segundos });
    return null;
  }
}

export class EstadoDoRelato {
  constructor(state) {
    this.estado = new Estado(state.storage, () => Math.floor(Date.now() / 1000));
  }

  async fetch(requisicao) {
    const { operacao, argumentos } = await requisicao.json();
    if (!OPERACOES.includes(operacao)) return new Response(null, { status: 404 });
    return Response.json(await this.estado[operacao](...argumentos));
  }
}

export function estadoRemoto(namespace) {
  const chamar = async (operacao, argumentos) => {
    const instancia = namespace.get(namespace.idFromName('relatos'));
    const resposta = await instancia.fetch('https://estado.interno/', { method: 'POST', body: JSON.stringify({ operacao, argumentos }) });
    return resposta.json();
  };
  return Object.fromEntries(OPERACOES.map(operacao => [operacao, (...argumentos) => chamar(operacao, argumentos)]));
}
