import { FORMATO } from './contrato.mjs';

const DIA_EM_MS = 24 * 60 * 60 * 1000;
const TOTAL = 't:';
const BILHETE = 'b:';
const DO_DIA = 'd:';
const DE_UMA_VEZ = 128;

export const MEMORIA_DO_BILHETE_EM_MS = 7 * DIA_EM_MS;
export const TETO_POR_DIA = 10000;
export const RESULTADO = Object.freeze({ CONTADO: 'contado', REPETIDO: 'repetido', CHEIO: 'cheio' });

const calendario = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaDe = instante => calendario.format(instante);

async function resumir(bilhete) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(bilhete));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function linhaDoTotal([chave, total]) {
  const [dia, etapa, origem] = chave.slice(TOTAL.length).split(':');
  return { dia, etapa, origem, total };
}

export class Contagem {
  constructor(armazenamento, agora = Date.now) {
    this.armazenamento = armazenamento;
    this.agora = agora;
    this.fila = Promise.resolve();
  }

  async contar({ etapa, origem, bilhete }) {
    const chaveDoBilhete = BILHETE + await resumir(bilhete);
    const vez = this.fila.then(() => this.somar(`${etapa}:${origem}`, chaveDoBilhete));
    this.fila = vez.catch(() => {});
    return vez;
  }

  async somar(etapaEOrigem, chaveDoBilhete) {
    const agora = this.agora();
    const vence = await this.armazenamento.get(chaveDoBilhete);
    if (vence > agora) return RESULTADO.REPETIDO;
    const dia = diaDe(agora);
    const chaveDoTotal = `${TOTAL}${dia}:${etapaEOrigem}`;
    const noDia = await this.armazenamento.get(DO_DIA + dia) ?? 0;
    if (noDia >= TETO_POR_DIA) return RESULTADO.CHEIO;
    const total = await this.armazenamento.get(chaveDoTotal) ?? 0;
    await this.armazenamento.put({ [chaveDoTotal]: total + 1, [DO_DIA + dia]: noDia + 1, [chaveDoBilhete]: agora + MEMORIA_DO_BILHETE_EM_MS });
    return RESULTADO.CONTADO;
  }

  async totais() {
    const guardados = await this.armazenamento.list({ prefix: TOTAL });
    return { formato: FORMATO, exemplo: false, linhas: [...guardados].map(linhaDoTotal) };
  }

  async esquecerBilhetes() {
    const guardados = [...await this.armazenamento.list({ prefix: BILHETE })];
    const vencidos = guardados.filter(([, vence]) => vence <= this.agora()).map(([chave]) => chave);
    for (let inicio = 0; inicio < vencidos.length; inicio += DE_UMA_VEZ) await this.armazenamento.delete(vencidos.slice(inicio, inicio + DE_UMA_VEZ));
    const vivos = guardados.map(([, vence]) => vence).filter(vence => vence > this.agora());
    return vivos.length > 0 ? Math.min(...vivos) : null;
  }
}
